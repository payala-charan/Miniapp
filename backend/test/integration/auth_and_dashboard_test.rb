require "test_helper"

class AuthAndDashboardTest < ActionDispatch::IntegrationTest
  test "registers a user, creates default personal account, and fetches dashboard" do
    post "/api/auth/register", params: {
      user: {
        name: "Test User",
        email: "testuser@example.com",
        password: "password123",
        password_confirmation: "password123"
      }
    }, as: :json

    assert_response :created
    body = JSON.parse(response.body)
    assert body["token"].present?
    assert_equal "INR", body["user"]["currency"]
    assert_equal 1, body["accounts"].length
    assert_equal "Personal Account", body["accounts"].first["name"]

    token = body["token"]

    get "/api/dashboard", headers: { "Authorization" => "Bearer #{token}" }, as: :json
    assert_response :ok
    dashboard = JSON.parse(response.body)
    assert_equal "INR", dashboard["financial_overview"]["currency"]
    assert dashboard["recent_transactions"].is_a?(Array)
  end

  test "rejects dashboard without valid token" do
    get "/api/dashboard", as: :json
    assert_response :unauthorized
  end
end
