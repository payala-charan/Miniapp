require "test_helper"

class AnalyticsAndExportTest < ActionDispatch::IntegrationTest
  def register_user
    post "/api/auth/register", params: {
      user: {
        name: "Priya",
        email: "priya@example.com",
        password: "password123",
        password_confirmation: "password123"
      }
    }, as: :json
    assert_response :created
    JSON.parse(response.body)
  end

  test "returns daily, weekly, monthly, yearly analytics and category distribution" do
    session = register_user
    token = session["token"]
    account_id = session["accounts"].first["id"]
    headers = { "Authorization" => "Bearer #{token}" }

    post "/api/expenses", params: {
      account_id: account_id,
      expense: {
        title: "Salary",
        amount: 50000,
        transaction_type: "income",
        category: "Salary",
        transaction_date: Date.current.to_s
      }
    }, headers: headers, as: :json
    assert_response :created

    post "/api/expenses", params: {
      account_id: account_id,
      expense: {
        title: "Groceries",
        amount: 3500,
        transaction_type: "expense",
        category: "Groceries",
        transaction_date: Date.current.to_s
      }
    }, headers: headers, as: :json
    assert_response :created

    %w[daily weekly monthly yearly].each do |period|
      get "/api/analytics/expenses",
          params: { account_id: account_id, period: period },
          headers: headers
      assert_response :ok
      body = JSON.parse(response.body)
      assert_equal period, body["period"]
      assert body["series"].length.positive?
      assert_equal 50000.0, body["totals"]["total_income"]
      assert_equal 3500.0, body["totals"]["total_expenses"]
      assert_equal 46500.0, body["totals"]["net_savings"]
      assert_equal "Groceries", body["category_distribution"].first["category"]
      assert_equal 100.0, body["category_distribution"].first["percentage"]
    end

    # Filtered CSV export
    get "/api/expenses/export",
        params: { account_id: account_id, format_type: "csv", category: "Groceries" },
        headers: headers
    assert_response :ok
    assert_includes response.content_type, "text/csv"
    assert_includes response.body, "Groceries"
    refute_includes response.body, "Salary"

    # Filtered Excel export
    get "/api/expenses/export",
        params: { account_id: account_id, format_type: "excel" },
        headers: headers
    assert_response :ok
    assert_includes response.content_type, "application/vnd.ms-excel"
    assert_includes response.body, "<Workbook"
    assert_includes response.body, "Salary"
    assert_includes response.body, "Groceries"

    # Period-to-period comparison (day, week, month, year)
    %w[day week month year].each do |mode|
      get "/api/analytics/compare",
          params: { account_id: account_id, mode: mode },
          headers: headers
      assert_response :ok
      cmp = JSON.parse(response.body)
      assert_equal mode, cmp["mode"]
      assert_equal 50000.0, cmp["period_a"]["income"]
      assert_equal 3500.0, cmp["period_a"]["expense"]
      assert_equal 3, cmp["chart_data"].length
    end
  end
end
