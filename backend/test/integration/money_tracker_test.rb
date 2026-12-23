require "test_helper"

class MoneyTrackerTest < ActionDispatch::IntegrationTest
  def register_and_token(name, email)
    post "/api/auth/register", params: {
      user: {
        name: name,
        email: email,
        password: "password123",
        password_confirmation: "password123"
      }
    }, as: :json
    assert_response :created
    JSON.parse(response.body)
  end

  def auth_headers(token)
    { "Authorization" => "Bearer #{token}" }
  end

  test "full transaction CRUD, balance math, filters, and threshold alert deduplication" do
    owner = register_and_token("Aarav", "aarav@example.com")
    token = owner["token"]
    account_id = owner["accounts"].first["id"]

    # Configure minimum balance threshold of ₹5000
    put "/api/accounts/#{account_id}/balance_threshold",
        params: { balance_threshold: { minimum_balance: 5000, is_active: true } },
        headers: auth_headers(token),
        as: :json
    assert_response :ok

    # Add Income: ₹10000
    post "/api/expenses",
         params: {
           account_id: account_id,
           expense: {
             title: "Monthly Salary",
             amount: 10000,
             transaction_type: "income",
             category: "Salary",
             description: "December payroll",
             transaction_date: Date.current.to_s
           }
         },
         headers: auth_headers(token),
         as: :json
    assert_response :created
    body = JSON.parse(response.body)
    assert_equal 10000.0, body["summary"]["available_balance"]
    assert_equal false, body["threshold_alert"]["triggered"]

    # Add Expense: ₹6000 -> Balance becomes ₹4000 (<= ₹5000 threshold -> notifies!)
    post "/api/expenses",
         params: {
           account_id: account_id,
           expense: {
             title: "Rent",
             amount: 6000,
             transaction_type: "expense",
             category: "Housing",
             transaction_date: Date.current.to_s
           }
         },
         headers: auth_headers(token),
         as: :json
    assert_response :created
    body = JSON.parse(response.body)
    assert_equal 4000.0, body["summary"]["available_balance"]
    assert_equal true, body["threshold_alert"]["triggered"]
    assert_equal true, body["threshold_alert"]["should_notify"]

    # Fetching list again should show triggered=true, should_notify=false (no duplicate toast spam)
    get "/api/expenses", params: { account_id: account_id, category: "Housing" }, headers: auth_headers(token)
    assert_response :ok
    list = JSON.parse(response.body)
    assert_equal 1, list["expenses"].length
    assert_equal "Rent", list["expenses"].first["title"]
    assert_equal true, list["threshold_alert"]["triggered"]
    assert_equal false, list["threshold_alert"]["should_notify"]

    # Update expense amount to ₹3000 -> Balance becomes ₹7000 (> ₹5000 -> alert clears!)
    rent_id = list["expenses"].first["id"]
    patch "/api/expenses/#{rent_id}",
          params: { account_id: account_id, expense: { amount: 3000 } },
          headers: auth_headers(token),
          as: :json
    assert_response :ok
    updated = JSON.parse(response.body)
    assert_equal 7000.0, updated["summary"]["available_balance"]
    assert_equal false, updated["threshold_alert"]["triggered"]

    # Delete expense -> Balance returns to ₹10000
    delete "/api/expenses/#{rent_id}", params: { account_id: account_id }, headers: auth_headers(token)
    assert_response :ok
    deleted = JSON.parse(response.body)
    assert_equal 10000.0, deleted["summary"]["available_balance"]
  end

  test "shared account permissions enforce viewer, editor, and unauthorized isolation" do
    owner = register_and_token("Owner", "owner@example.com")
    member = register_and_token("Member", "member@example.com")
    stranger = register_and_token("Stranger", "stranger@example.com")

    # Owner creates shared account
    post "/api/accounts",
         params: { account: { name: "Family Budget", account_type: "shared" } },
         headers: auth_headers(owner["token"]),
         as: :json
    assert_response :created
    shared_id = JSON.parse(response.body)["account"]["id"]

    # Invite member as viewer
    post "/api/accounts/#{shared_id}/invite",
         params: { email: "member@example.com", role: "viewer" },
         headers: auth_headers(owner["token"]),
         as: :json
    assert_response :created

    # Viewer can read
    get "/api/expenses", params: { account_id: shared_id }, headers: auth_headers(member["token"])
    assert_response :ok

    # Viewer cannot create
    post "/api/expenses",
         params: { account_id: shared_id, expense: { title: "Milk", amount: 60, transaction_type: "expense", category: "Food" } },
         headers: auth_headers(member["token"]),
         as: :json
    assert_response :forbidden

    # Stranger cannot access at all
    get "/api/expenses", params: { account_id: shared_id }, headers: auth_headers(stranger["token"])
    assert_response :not_found

    # Owner upgrades member to editor -> now member can create!
    patch "/api/accounts/#{shared_id}/members/#{member['user']['id']}",
          params: { role: "editor" },
          headers: auth_headers(owner["token"]),
          as: :json
    assert_response :ok

    post "/api/expenses",
         params: { account_id: shared_id, expense: { title: "Milk", amount: 60, transaction_type: "expense", category: "Food" } },
         headers: auth_headers(member["token"]),
         as: :json
    assert_response :created
  end
end
