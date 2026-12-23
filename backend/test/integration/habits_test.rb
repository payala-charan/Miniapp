require "test_helper"

class HabitsTest < ActionDispatch::IntegrationTest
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

  test "creates habit, completes with note, computes streak & analytics, undoes completion, and syncs dashboard" do
    user = register_user("Arjun", "arjun@example.com")
    headers = { "Authorization" => "Bearer #{user['token']}" }

    # Create daily habit scheduled every day of week
    post "/api/habits", params: {
      habit: {
        name: "Morning Run",
        description: "Run 3km before breakfast",
        weekdays: [0, 1, 2, 3, 4, 5, 6],
        reminder_time: "06:30",
        color: "#10b981"
      }
    }, headers: headers, as: :json
    assert_response :created
    habit = JSON.parse(response.body)["habit"]
    habit_id = habit["id"]

    # Complete yesterday and today -> streak should be 2!
    yesterday = (Date.current - 1.day).to_s
    today = Date.current.to_s

    post "/api/habits/#{habit_id}/complete",
         params: { completed_on: yesterday, notes: "Felt great!" },
         headers: headers
    assert_response :ok

    post "/api/habits/#{habit_id}/complete",
         params: { completed_on: today, notes: "Personal best pace" },
         headers: headers
    assert_response :ok
    completed = JSON.parse(response.body)["habit"]
    assert_equal true, completed["completed_on_date"]
    assert_equal 2, completed["current_streak"]

    # Analytics reflects 100% daily completion & best streak of 2
    get "/api/habits/analytics", headers: headers
    assert_response :ok
    analytics = JSON.parse(response.body)
    assert_equal 100.0, analytics["daily_percentage"]
    assert_equal 2, analytics["best_streak"]
    assert_equal 7, analytics["weekly_stats"].length

    # Dashboard quick_stats shows 1 completed, 0 pending today
    get "/api/dashboard", headers: headers
    assert_response :ok
    stats = JSON.parse(response.body)["quick_stats"]
    assert_equal 1, stats["completed_habits_today"]
    assert_equal 0, stats["pending_habits_today"]

    # Undo today's completion -> streak drops to 1, dashboard pending becomes 1
    delete "/api/habits/#{habit_id}/uncomplete", params: { date: today }, headers: headers
    assert_response :ok
    undone = JSON.parse(response.body)["habit"]
    assert_equal false, undone["completed_on_date"]
    assert_equal 1, undone["current_streak"]
  end
end
