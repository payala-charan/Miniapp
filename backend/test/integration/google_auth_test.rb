require "test_helper"
require "minitest/mock"

class GoogleAuthTest < ActionDispatch::IntegrationTest
  CLIENT_ID = "test-client.apps.googleusercontent.com".freeze
  GOOGLE_KEY = JWT::JWK.new(OpenSSL::PKey::RSA.new(2048), kid: "google-key")
  OTHER_KEY = JWT::JWK.new(OpenSSL::PKey::RSA.new(2048), kid: "google-key")

  setup do
    @saved_client_id = ENV["GOOGLE_CLIENT_ID"]
    ENV["GOOGLE_CLIENT_ID"] = CLIENT_ID
  end

  teardown { ENV["GOOGLE_CLIENT_ID"] = @saved_client_id }

  def json
    JSON.parse(response.body)
  end

  def id_token(key: GOOGLE_KEY, **claims)
    payload = {
      iss: "https://accounts.google.com", aud: CLIENT_ID, sub: "google-123",
      email: "asha@example.com", email_verified: true, name: "Asha Rao",
      iat: Time.now.to_i, exp: 1.hour.from_now.to_i
    }.merge(claims).compact
    JWT.encode(payload, key.signing_key, "RS256", kid: key.kid)
  end

  # Serves our own public key in place of Google's, so nothing leaves the machine.
  def with_google_keys(keys = -> { { keys: [ GOOGLE_KEY.export ] } }, &block)
    GoogleIdToken.stub(:fetch_keys, keys, &block)
  end

  def google_sign_in(token = id_token)
    with_google_keys { post "/api/auth/google", params: { id_token: token }, as: :json }
  end

  def google_link(password, token = id_token)
    with_google_keys { post "/api/auth/google/link", params: { id_token: token, password: password }, as: :json }
  end

  def password_user(email: "asha@example.com")
    User.create!(name: "Asha", email: email, password: "password123")
  end

  def password_login(password = "password123")
    post "/api/auth/login", params: { user: { email: "asha@example.com", password: password } }, as: :json
  end

  def assert_rejected(status, code)
    assert_response status
    assert_equal code, json["code"]
    assert json["error"].present?
    assert_nil json["token"]
  end

  test "a new Google user gets an account and a working session" do
    assert_difference("User.count", 1) { google_sign_in }

    assert_response :created
    assert_equal "Asha Rao", json["user"]["name"]
    assert_equal "asha@example.com", json["user"]["email"]
    assert_equal [ "Personal Account" ], json["accounts"].pluck("name")
    assert_equal "google-123", User.last.google_uid

    get "/api/dashboard", headers: { "Authorization" => "Bearer #{json['token']}" }
    assert_response :ok
  end

  test "a returning Google user is recognised by uid even after changing email" do
    google_sign_in
    user_id = json["user"]["id"]

    assert_no_difference("User.count") { google_sign_in(id_token(email: "new@example.com")) }
    assert_response :ok
    assert_equal user_id, json["user"]["id"]
    assert_equal "asha@example.com", json["user"]["email"]
  end

  test "a missing Google name falls back to the email" do
    google_sign_in(id_token(name: nil))
    assert_response :created
    assert_equal "asha@example.com", json["user"]["name"]
  end

  test "a password account is not linked without its password" do
    user = password_user

    assert_no_difference("User.count") { google_sign_in(id_token(email: "Asha@Example.com")) }
    assert_rejected :conflict, "google_link_required"
    assert_nil user.reload.google_uid

    google_link("wrong-password")
    assert_rejected :unauthorized, "invalid_password"
    assert_nil user.reload.google_uid
  end

  test "linking keeps the account's data and both ways to sign in" do
    user = password_user
    shared = Account.create!(name: "Home", account_type: "shared", owner: User.create!(name: "Owner", email: "owner@example.com", password: "password123"))
    shared.account_memberships.create!(user: user, role: "viewer")
    memberships = user.account_memberships.order(:id).pluck(:account_id, :role)

    assert_no_difference("User.count") { google_link("password123") }
    assert_response :ok
    assert_equal user.id, json["user"]["id"]
    assert_equal memberships, user.account_memberships.order(:id).pluck(:account_id, :role)

    google_sign_in
    assert_response :ok
    assert_equal user.id, json["user"]["id"]

    password_login
    assert_response :ok
  end

  test "an account connected to one Google account refuses another" do
    password_user.update!(google_uid: "someone-else")

    google_sign_in
    assert_rejected :conflict, "google_account_conflict"
    google_link("password123")
    assert_rejected :conflict, "google_account_conflict"
  end

  test "linking also needs a valid Google token" do
    user = password_user
    google_link("password123", id_token(key: OTHER_KEY))
    assert_rejected :unauthorized, "google_token_invalid"
    assert_nil user.reload.google_uid
  end

  test "rejects forged and misdirected tokens" do
    unsigned = JWT.encode({ sub: "google-123", aud: CLIENT_ID, iss: "https://accounts.google.com" }, nil, "none")
    public_key_as_secret = JWT.encode(
      { sub: "google-123", aud: CLIENT_ID, iss: "https://accounts.google.com", exp: 1.hour.from_now.to_i },
      GOOGLE_KEY.public_key.to_pem, "HS256", kid: "google-key"
    )

    {
      "garbage" => "not-a-token",
      "wrong signature" => id_token(key: OTHER_KEY),
      "no signature" => unsigned,
      "wrong algorithm" => public_key_as_secret,
      "another app's token" => id_token(aud: "another-app"),
      "wrong issuer" => id_token(iss: "https://evil.example.com"),
      "no subject" => id_token(sub: nil),
      "blank subject" => id_token(sub: ""),
      "no expiry" => id_token(exp: nil)
    }.each do |label, token|
      assert_no_difference("User.count", label) { google_sign_in(token) }
      assert_rejected :unauthorized, "google_token_invalid"
    end
  end

  test "rejects an expired token" do
    assert_no_difference("User.count") { google_sign_in(id_token(exp: 1.minute.ago.to_i)) }
    assert_rejected :unauthorized, "google_token_expired"
  end

  test "rejects an unverified or missing email" do
    [ { email_verified: false }, { email_verified: nil }, { email: nil } ].each do |claims|
      assert_no_difference("User.count") { google_sign_in(id_token(**claims)) }
      assert_rejected :forbidden, "google_email_unverified"
    end
  end

  test "a cancelled sign-in without a token is a bad request" do
    post "/api/auth/google", params: {}, as: :json
    assert_response :bad_request
  end

  test "reports Google being unreachable or not configured" do
    with_google_keys(-> { raise GoogleIdToken::KeysUnavailable, "timeout" }) do
      post "/api/auth/google", params: { id_token: id_token }, as: :json
    end
    assert_rejected :service_unavailable, "google_unavailable"

    ENV["GOOGLE_CLIENT_ID"] = ""
    google_sign_in
    assert_rejected :service_unavailable, "google_unavailable"
  end

  test "network failures while fetching Google's keys are handled" do
    Net::HTTP.stub(:start, ->(*, **) { raise Net::OpenTimeout }) do
      post "/api/auth/google", params: { id_token: id_token }, as: :json
    end
    assert_rejected :service_unavailable, "google_unavailable"
  end

  test "keys are cached, and an unknown key refetches at most every five minutes" do
    fetches = 0
    keys = -> { fetches += 1; { keys: [ GOOGLE_KEY.export ] } }
    unknown = id_token(key: JWT::JWK.new(OpenSSL::PKey::RSA.new(2048), kid: "made-up"))

    Rails.stub(:cache, ActiveSupport::Cache::MemoryStore.new) do
      with_google_keys(keys) do
        2.times { GoogleIdToken.verify(id_token) }
        assert_equal 1, fetches

        2.times { assert_raises(GoogleIdToken::Invalid) { GoogleIdToken.verify(unknown) } }
        assert_equal 1, fetches

        travel 6.minutes
        assert_raises(GoogleIdToken::Invalid) { GoogleIdToken.verify(unknown) }
        assert_equal 2, fetches
      end
    end
  end

  test "losing a race to create the same user signs in the winner" do
    google_sign_in
    winner_id = json["user"]["id"]
    identity = GoogleIdToken::Identity.new(uid: "google-123", email: "asha@example.com", name: "Asha Rao")

    # The first lookup runs before the other request has committed.
    original = GoogleSignIn.method(:find)
    calls = 0
    racing_find = ->(arg) { (calls += 1) == 1 ? nil : original.call(arg) }

    assert_no_difference("User.count") do
      GoogleSignIn.stub(:find, racing_find) { assert_equal winner_id, GoogleSignIn.call(identity).id }
    end
    assert_equal 2, calls
  end

  test "database failures give a generic error" do
    GoogleSignIn.stub(:call, ->(*) { raise ActiveRecord::StatementInvalid, "secret detail" }) { google_sign_in }
    assert_response :internal_server_error
    assert_not_includes response.body, "secret detail"
  end

  test "the ID token is filtered from logs" do
    filter = ActiveSupport::ParameterFilter.new(Rails.application.config.filter_parameters)
    assert_equal "[FILTERED]", filter.filter("id_token" => "abc")["id_token"]
  end

  test "password sign-in is unchanged and closed to Google-only users" do
    google_sign_in
    password_login
    assert_response :unauthorized

    post "/api/auth/register", params: { user: { name: "Asha", email: "asha@example.com", password: "password123" } }, as: :json
    assert_response :unprocessable_entity
  end

  test "protected routes reject a raw Google token" do
    get "/api/auth/me", headers: { "Authorization" => "Bearer #{id_token}" }
    assert_response :unauthorized
  end
end
