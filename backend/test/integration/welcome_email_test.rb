require "test_helper"
require "minitest/mock"

class WelcomeEmailTest < ActionDispatch::IntegrationTest
  include ActiveJob::TestHelper

  CONFIG = {
    "EMAILJS_SERVICE_ID" => "service_test",
    "EMAILJS_PUBLIC_KEY" => "public_test",
    "EMAILJS_PRIVATE_KEY" => "private_test",
    "EMAILJS_WELCOME_TEMPLATE_ID" => "template_welcome"
  }.freeze
  Response = Struct.new(:code, :body)

  # Stands in for the open connection to EmailJS and records what was posted.
  class FakeHttp
    attr_reader :requests

    def initialize(reply)
      @reply = reply
      @requests = []
    end

    def post(path, body, headers)
      @requests << { path: path, body: JSON.parse(body), headers: headers }
      @reply.is_a?(Class) ? raise(@reply) : @reply
    end
  end

  setup do
    @saved_env = CONFIG.keys.index_with { |key| ENV[key] }
    CONFIG.each { |key, value| ENV[key] = value }
  end

  teardown { @saved_env.each { |key, value| ENV[key] = value } }

  def json
    JSON.parse(response.body)
  end

  def register(**overrides)
    post "/api/auth/register", params: {
      user: { name: "Asha Rao", email: "Asha@Example.com", password: "password123", password_confirmation: "password123" }.merge(overrides)
    }, as: :json
  end

  # Replaces EmailJS with a fixed reply (or an exception class) and returns the requests it got.
  def with_emailjs(reply = Response.new("200", "OK"))
    http = FakeHttp.new(reply)
    @hosts = []
    start = lambda do |host, *_args, **_options, &block|
      @hosts << host
      block.call(http)
    end
    Net::HTTP.stub(:start, start) { yield }
    http.requests
  end

  def capture_log
    output = StringIO.new
    logger = ActiveSupport::Logger.new(output)
    Rails.logger.broadcast_to(logger)
    yield
    output.string
  ensure
    Rails.logger.stop_broadcasting_to(logger)
  end

  test "registration sends the saved user's name and email with the welcome template" do
    requests = with_emailjs { perform_enqueued_jobs { register } }

    assert_response :created
    assert_equal %w[accounts token user], json.keys.sort
    assert_equal 1, requests.size
    assert_equal [ "api.emailjs.com" ], @hosts
    assert_equal "/api/v1.0/email/send", requests.first[:path]
    assert_equal "application/json", requests.first[:headers]["Content-Type"]
    assert_equal(
      {
        "service_id" => "service_test",
        "template_id" => "template_welcome",
        "user_id" => "public_test",
        "accessToken" => "private_test",
        # The email is the normalized one from the database, not the one typed in.
        "template_params" => { "name" => "Asha Rao", "email" => "asha@example.com" }
      },
      requests.first[:body]
    )
  end

  test "registration queues the email instead of waiting for it" do
    requests = with_emailjs { register }

    assert_response :created
    assert_empty requests
    assert_enqueued_jobs 1, only: WelcomeEmailJob
    assert_enqueued_with(job: WelcomeEmailJob, args: [ User.find_by!(email: "asha@example.com") ])
  end

  test "a failed registration sends nothing" do
    assert_no_enqueued_jobs(only: WelcomeEmailJob) do
      assert_no_difference("User.count") do
        register(password: "123", password_confirmation: "123")
        assert_response :unprocessable_entity
        register(email: "not-an-email")
        assert_response :unprocessable_entity
      end
    end
  end

  test "registering an existing email sends nothing" do
    register
    assert_no_enqueued_jobs(only: WelcomeEmailJob) { register }
    assert_response :unprocessable_entity
  end

  test "logging in sends nothing" do
    register
    assert_no_enqueued_jobs(only: WelcomeEmailJob) do
      post "/api/auth/login", params: { user: { email: "asha@example.com", password: "password123" } }, as: :json
      assert_response :ok
    end
  end

  test "Google sign-in sends the email only when it creates the user" do
    identity = GoogleIdToken::Identity.new(uid: "google-123", email: "asha@example.com", name: "Asha Rao")

    GoogleIdToken.stub(:verify, identity) do
      assert_enqueued_jobs(1, only: WelcomeEmailJob) { post "/api/auth/google", params: { id_token: "x" }, as: :json }
      assert_response :created

      assert_no_enqueued_jobs(only: WelcomeEmailJob) { post "/api/auth/google", params: { id_token: "x" }, as: :json }
      assert_response :ok
    end
  end

  test "a refusal keeps the user, is not retried, and is logged without secrets" do
    requests = nil
    log = capture_log do
      requests = with_emailjs(Response.new("403", "Bad key private_test for asha@example.com")) { perform_enqueued_jobs { register } }
    end

    assert_response :created
    assert User.exists?(email: "asha@example.com")
    assert_equal 1, requests.size
    assert_match(/\[welcome email\] not sent to user \d+: Rejected \(HTTP 403: Bad key \[FILTERED\] for \[FILTERED\]\)/, log)
    assert_not_includes log, "private_test"
  end

  test "temporary failures are retried five times without creating another user" do
    [ Response.new("503", "Unavailable"), Response.new("429", "Too many requests"), Net::OpenTimeout ].each_with_index do |reply, index|
      requests = nil
      assert_difference("User.count", 1) do
        requests = with_emailjs(reply) { perform_enqueued_jobs { register(email: "user#{index}@example.com") } }
      end
      assert_response :created
      assert_equal 5, requests.size
    end
  end

  test "a request that may have gone through is not repeated" do
    requests = with_emailjs(Net::ReadTimeout) { perform_enqueued_jobs { register } }

    assert_response :created
    assert_equal 1, requests.size
  end

  test "missing configuration is logged by name and nothing is sent" do
    CONFIG.each_key do |key|
      saved = ENV.delete(key)
      requests = nil
      log = capture_log do
        requests = with_emailjs { perform_enqueued_jobs { register(email: "#{key.downcase}@example.com") } }
      end

      assert_response :created
      assert_empty requests
      assert_includes log, "NotConfigured (missing #{key})"
    ensure
      ENV[key] = saved
    end
  end

  test "a queue failure does not fail the registration" do
    WelcomeEmailJob.stub(:perform_later, ->(*) { raise "queue down" }) do
      assert_difference("User.count", 1) { register }
    end
    assert_response :created
    assert json["token"].present?
  end
end
