require "test_helper"

class FullIntegrationTest < ActionDispatch::IntegrationTest
  def register_user(name, email)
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

  test "end-to-end cross-module workflow syncs dashboard accurately and enforces strict isolation" do
    alice = register_user("Alice", "alice@example.com")
    bob = register_user("Bob", "bob@example.com")

    alice_headers = { "Authorization" => "Bearer #{alice['token']}" }
    bob_headers = { "Authorization" => "Bearer #{bob['token']}" }
    alice_account_id = alice["accounts"].first["id"]

    # 1. Login check
    post "/api/auth/login", params: {
      user: { email: "alice@example.com", password: "password123" }
    }, as: :json
    assert_response :ok

    # 2. Money Tracker: Income + Expense
    post "/api/expenses", params: {
      account_id: alice_account_id,
      expense: {
        title: "Consulting",
        amount: 25000,
        transaction_type: "income",
        category: "Freelance",
        transaction_date: Date.current.to_s
      }
    }, headers: alice_headers, as: :json
    assert_response :created

    post "/api/expenses", params: {
      account_id: alice_account_id,
      expense: {
        title: "Laptop Stand",
        amount: 2500,
        transaction_type: "expense",
        category: "Shopping",
        transaction_date: Date.current.to_s
      }
    }, headers: alice_headers, as: :json
    assert_response :created

    # 3. Document Storage
    tmp = Tempfile.new(["invoice", ".pdf"])
    tmp.binmode
    tmp.write("%PDF-1.4 sample")
    tmp.rewind
    pdf = Rack::Test::UploadedFile.new(tmp.path, "application/pdf", true, original_filename: "invoice.pdf")

    post "/api/documents",
         params: { file: pdf, title: "Client Invoice", category: "Finance" },
         headers: alice_headers
    assert_response :created
    doc_id = JSON.parse(response.body)["document"]["id"]

    # 4. Personal Notes
    post "/api/notes", params: {
      note: { title: "Tax Reminder", content: "File quarterly GST", category: "Finance", pinned: true }
    }, headers: alice_headers, as: :json
    assert_response :created
    note_id = JSON.parse(response.body)["note"]["id"]

    # 5. Habit Tracker (2 habits scheduled today, 1 completed, 1 pending)
    post "/api/habits", params: {
      habit: { name: "Hydrate", weekdays: [0, 1, 2, 3, 4, 5, 6] }
    }, headers: alice_headers, as: :json
    assert_response :created
    habit1_id = JSON.parse(response.body)["habit"]["id"]

    post "/api/habits", params: {
      habit: { name: "Stretch", weekdays: [0, 1, 2, 3, 4, 5, 6] }
    }, headers: alice_headers, as: :json
    assert_response :created

    post "/api/habits/#{habit1_id}/complete",
         params: { completed_on: Date.current.to_s, notes: "3L water" },
         headers: alice_headers
    assert_response :ok

    # 6. Verify Dashboard aggregates all 4 modules accurately for Alice
    get "/api/dashboard", params: { account_id: alice_account_id }, headers: alice_headers
    assert_response :ok
    dash = JSON.parse(response.body)

    assert_equal 25000.0, dash["financial_overview"]["total_income"]
    assert_equal 2500.0, dash["financial_overview"]["total_expenses"]
    assert_equal 22500.0, dash["financial_overview"]["available_balance"]
    assert_equal 1, dash["quick_stats"]["total_documents"]
    assert_equal 1, dash["quick_stats"]["total_notes"]
    assert_equal 1, dash["quick_stats"]["completed_habits_today"]
    assert_equal 1, dash["quick_stats"]["pending_habits_today"]

    # 7. Verify Bob cannot access ANY of Alice's private resources
    get "/api/expenses", params: { account_id: alice_account_id }, headers: bob_headers
    assert_response :not_found

    get "/api/documents/#{doc_id}", headers: bob_headers
    assert_response :not_found

    get "/api/notes/#{note_id}", headers: bob_headers
    assert_response :not_found

    get "/api/habits/#{habit1_id}", headers: bob_headers
    assert_response :not_found
  end
end
