require "test_helper"

class DocumentsTest < ActionDispatch::IntegrationTest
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

  def create_temp_file(filename, content, content_type)
    file = Tempfile.new([File.basename(filename, ".*"), File.extname(filename)])
    file.binmode
    file.write(content)
    file.rewind
    Rack::Test::UploadedFile.new(file.path, content_type, true, original_filename: filename)
  end

  test "uploads, lists, renames, downloads, deletes documents and enforces user isolation" do
    owner = register_user("Kiran", "kiran@example.com")
    other = register_user("Other", "other@example.com")
    owner_headers = { "Authorization" => "Bearer #{owner['token']}" }
    other_headers = { "Authorization" => "Bearer #{other['token']}" }

    # Rejects unsupported file extension (.exe)
    bad_file = create_temp_file("malware.exe", "MZ", "application/octet-stream")
    post "/api/documents",
         params: { file: bad_file, title: "Bad File", category: "Personal" },
         headers: owner_headers
    assert_response :unprocessable_entity

    # Uploads valid CSV file
    csv_file = create_temp_file("budget.csv", "Item,Amount\nRent,12000\n", "text/csv")
    post "/api/documents",
         params: { file: csv_file, title: "Monthly Budget", category: "Finance" },
         headers: owner_headers
    assert_response :created
    doc = JSON.parse(response.body)["document"]
    assert_equal "Monthly Budget", doc["title"]
    assert_equal "csv", doc["extension"]
    assert_equal false, doc["is_image"]

    doc_id = doc["id"]

    # Owner can list & search
    get "/api/documents", params: { search: "Budget", category: "Finance" }, headers: owner_headers
    assert_response :ok
    assert_equal 1, JSON.parse(response.body)["documents"].length

    # Owner can rename
    patch "/api/documents/#{doc_id}",
          params: { document: { title: "Annual Budget", category: "Tax" } },
          headers: owner_headers,
          as: :json
    assert_response :ok
    assert_equal "Annual Budget", JSON.parse(response.body)["document"]["title"]

    # Owner can download securely
    get "/api/documents/#{doc_id}/download", headers: owner_headers
    assert_response :ok
    assert_includes response.body, "Rent,12000"

    # Other user CANNOT download or delete owner's document
    get "/api/documents/#{doc_id}/download", headers: other_headers
    assert_response :not_found

    delete "/api/documents/#{doc_id}", headers: other_headers
    assert_response :not_found

    # Owner can delete
    delete "/api/documents/#{doc_id}", headers: owner_headers
    assert_response :ok
  end
end
