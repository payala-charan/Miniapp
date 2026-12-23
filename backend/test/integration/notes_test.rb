require "test_helper"

class NotesTest < ActionDispatch::IntegrationTest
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

  test "creates, searches, pins, updates, deletes notes and isolates per user" do
    user = register_user("Meera", "meera@example.com")
    other = register_user("Raj", "raj@example.com")
    headers = { "Authorization" => "Bearer #{user['token']}" }
    other_headers = { "Authorization" => "Bearer #{other['token']}" }

    post "/api/notes", params: {
      note: {
        title: "2026 Goals",
        content: "Save 30% of monthly salary and read 12 books.",
        category: "Personal",
        pinned: false
      }
    }, headers: headers, as: :json
    assert_response :created
    note = JSON.parse(response.body)["note"]
    assert_equal "2026 Goals", note["title"]
    assert_equal false, note["pinned"]

    # Pin and update
    patch "/api/notes/#{note['id']}", params: {
      note: { pinned: true, category: "Goals" }
    }, headers: headers, as: :json
    assert_response :ok
    updated = JSON.parse(response.body)["note"]
    assert_equal true, updated["pinned"]
    assert_equal "Goals", updated["category"]

    # Search & pinned filter
    get "/api/notes", params: { search: "salary", pinned: "true" }, headers: headers
    assert_response :ok
    assert_equal 1, JSON.parse(response.body)["notes"].length

    # Isolation: another user cannot read or delete Meera's note
    get "/api/notes/#{note['id']}", headers: other_headers
    assert_response :not_found

    delete "/api/notes/#{note['id']}", headers: other_headers
    assert_response :not_found

    # Owner deletes note
    delete "/api/notes/#{note['id']}", headers: headers
    assert_response :ok
  end
end
