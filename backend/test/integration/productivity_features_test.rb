require "test_helper"

class ProductivityFeaturesTest < ActionDispatch::IntegrationTest
  include ActiveSupport::Testing::TimeHelpers

  def register(name)
    post "/api/auth/register", params: {
      user: { name: name, email: "#{name.downcase}@example.com", password: "password123", password_confirmation: "password123" }
    }, as: :json
    assert_response :created
    body = JSON.parse(response.body)
    [{ "Authorization" => "Bearer #{body['token']}" }, body["accounts"].first["id"]]
  end

  def json
    JSON.parse(response.body)
  end

  def create_recurring(headers, account_id, **attrs)
    post "/api/accounts/#{account_id}/recurring_transactions", params: {
      recurring_transaction: {
        title: "Rent", amount: 15_000, transaction_type: "expense", category: "Housing & Rent",
        frequency: "monthly", start_date: Date.current.to_s
      }.merge(attrs)
    }, headers: headers, as: :json
  end

  def posted_dates(headers, account_id)
    get "/api/expenses", params: { account_id: account_id }, headers: headers
    assert_response :ok
    json["expenses"].map { |e| e["transaction_date"] }.sort
  end

  test "recurring posts catch up once each and keep the month-end date" do
    travel_to Time.zone.local(2027, 1, 31, 10) do
      @headers, @account_id = register("Asha")
      create_recurring(@headers, @account_id)
      assert_response :created
      assert_equal "2027-02-28", json["recurring_transaction"]["next_run_on"]
      assert_equal ["2027-01-31"], posted_dates(@headers, @account_id)
    end

    travel_to Time.zone.local(2027, 3, 31, 10) do
      # Tokens last 7 days, so sign in again two months later.
      post "/api/auth/login", params: { user: { email: "asha@example.com", password: "password123" } }, as: :json
      headers = { "Authorization" => "Bearer #{json['token']}" }
      expected = %w[2027-01-31 2027-02-28 2027-03-31]
      assert_equal expected, posted_dates(headers, @account_id)
      assert_equal expected, posted_dates(headers, @account_id), "a second visit must not post again"
    end
  end

  test "resuming a paused schedule does not back-fill and an end date stops it" do
    travel_to Time.zone.local(2027, 1, 4, 10)
    headers, account_id = register("Bina")
    create_recurring(headers, account_id, frequency: "weekly", end_date: "2027-01-25")
    id = json["recurring_transaction"]["id"]
    path = "/api/accounts/#{account_id}/recurring_transactions/#{id}"

    patch path, params: { recurring_transaction: { active: false } }, headers: headers, as: :json
    travel_to Time.zone.local(2027, 1, 10, 10)
    assert_equal ["2027-01-04"], posted_dates(headers, account_id)

    patch path, params: { recurring_transaction: { active: true } }, headers: headers, as: :json
    assert_equal "2027-01-11", json["recurring_transaction"]["next_run_on"]

    RecurringTransaction.find(id).post_due!(Date.new(2027, 3, 1))
    assert_equal %w[2027-01-04 2027-01-11 2027-01-18 2027-01-25], posted_dates(headers, account_id)
    assert_equal false, RecurringTransaction.find(id).active

    delete path, headers: headers
    assert_response :ok
    assert_equal 4, posted_dates(headers, account_id).size, "history stays after deleting the schedule"
  end

  test "rejects invalid schedules" do
    headers, account_id = register("Chitra")
    create_recurring(headers, account_id, start_date: (Date.current - 1).to_s)
    assert_response :unprocessable_entity
    create_recurring(headers, account_id, frequency: "hourly")
    assert_response :unprocessable_entity
  end

  test "budgets track this month and alert once per level" do
    headers, account_id = register("Deepa")
    post "/api/accounts/#{account_id}/budgets",
         params: { budget: { category: "Groceries", monthly_limit: 1000 } }, headers: headers, as: :json
    assert_response :created

    spend = lambda do |amount|
      post "/api/expenses", params: {
        account_id: account_id,
        expense: { title: "Shop", amount: amount, transaction_type: "expense", category: "Groceries" }
      }, headers: headers, as: :json
      assert_response :created
      json["budget_alert"]&.fetch("status")
    end
    assert_nil spend.call(700)
    assert_equal "warning", spend.call(150)
    assert_nil spend.call(50)
    assert_equal "over", spend.call(100)

    get "/api/accounts/#{account_id}/budgets", headers: headers
    budget = json["budgets"].first
    assert_equal [1000.0, 100.0, "over"], budget.values_at("spent", "percent", "status")

    post "/api/accounts/#{account_id}/budgets",
         params: { budget: { category: "Groceries", monthly_limit: 5 } }, headers: headers, as: :json
    assert_response :unprocessable_entity
  end

  test "viewers can read but not change budgets and schedules, strangers see nothing" do
    owner, = register("Esha")
    viewer, = register("Farah")
    stranger, = register("Gita")
    post "/api/accounts", params: { account: { name: "Home", account_type: "shared" } }, headers: owner, as: :json
    shared_id = json["account"]["id"]
    post "/api/accounts/#{shared_id}/invite", params: { email: "farah@example.com", role: "viewer" }, headers: owner, as: :json

    get "/api/accounts/#{shared_id}/budgets", headers: viewer
    assert_response :ok
    post "/api/accounts/#{shared_id}/budgets",
         params: { budget: { category: "Travel", monthly_limit: 10 } }, headers: viewer, as: :json
    assert_response :forbidden
    create_recurring(viewer, shared_id)
    assert_response :forbidden
    get "/api/accounts/#{shared_id}/recurring_transactions", headers: stranger
    assert_response :not_found
  end

  test "reminders list pending habits and drop them once done, heatmap counts them" do
    headers, account_id = register("Hema")
    post "/api/habits", params: { habit: { name: "Walk", reminder_time: "07:30", weekdays: (0..6).to_a } }, headers: headers, as: :json
    habit_id = json["habit"]["id"]
    create_recurring(headers, account_id, start_date: (Date.current + 3).to_s)

    get "/api/reminders", params: { account_id: account_id }, headers: headers
    assert_response :ok
    assert_equal [["Walk", "07:30"]], json["habits"].map { |h| h.values_at("name", "reminder_time") }
    assert_equal ["Rent"], json["upcoming"].map { |u| u["title"] }

    post "/api/habits/#{habit_id}/complete", params: { completed_on: Date.current.to_s }, headers: headers, as: :json
    get "/api/reminders", params: { account_id: account_id }, headers: headers
    assert_empty json["habits"]

    get "/api/habits/heatmap", headers: headers
    assert_equal 365, json["days"].size
    assert_equal({ "date" => Date.current.to_s, "completed" => 1, "scheduled" => 1 }, json["days"].last)
  end

  test "search covers every module and stays private, notes keep a colour" do
    headers, account_id = register("Isha")
    other, = register("Jaya")
    post "/api/notes", params: { note: { title: "Goa trip", content: "- [ ] Tickets", color: "green" } }, headers: headers, as: :json
    assert_equal "green", json["note"]["color"]
    post "/api/notes", params: { note: { title: "Bad", content: "x", color: "neon" } }, headers: headers, as: :json
    assert_response :unprocessable_entity
    post "/api/expenses", params: {
      account_id: account_id, expense: { title: "Goa hotel", amount: 10, transaction_type: "expense", category: "Travel" }
    }, headers: headers, as: :json

    get "/api/search", params: { q: "goa" }, headers: headers
    assert_equal ["Goa hotel"], json["transactions"].map { |t| t["title"] }
    assert_equal ["Goa trip"], json["notes"].map { |n| n["title"] }

    get "/api/search", params: { q: "goa" }, headers: other
    assert(json.values.all?(&:empty?))
  end
end
