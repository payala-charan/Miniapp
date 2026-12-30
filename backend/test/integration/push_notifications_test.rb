require "test_helper"
require "minitest/mock"
require "rake"

class PushNotificationsTest < ActionDispatch::IntegrationTest
  include ActiveSupport::Testing::TimeHelpers

  VAPID_KEYS = %w[VAPID_PUBLIC_KEY VAPID_PRIVATE_KEY VAPID_SUBJECT].freeze
  ENV_KEYS = [*VAPID_KEYS, "CRON_SECRET"].freeze
  PushResponse = Struct.new(:body, :code)

  setup do
    @saved_env = ENV_KEYS.index_with { |key| ENV[key] }
    ENV_KEYS.each { |key| ENV.delete(key) }
  end

  teardown do
    @saved_env.each { |key, value| ENV[key] = value }
  end

  def json
    JSON.parse(response.body)
  end

  def configure_vapid
    key = WebPush.generate_key
    ENV["VAPID_PUBLIC_KEY"] = key.public_key
    ENV["VAPID_PRIVATE_KEY"] = key.private_key
    ENV["VAPID_SUBJECT"] = "mailto:test@example.com"
  end

  def register(name)
    post "/api/auth/register", params: {
      user: { name: name, email: "#{name.downcase}@example.com", password: "password123", password_confirmation: "password123" }
    }, as: :json
    assert_response :created
    [{ "Authorization" => "Bearer #{json['token']}" }, User.find(json["user"]["id"])]
  end

  def endpoint(name = "device-1")
    "https://push.example.com/send/#{name}"
  end

  def subscribe(headers, url: endpoint, p256dh: "p256dh-key", auth: "auth-key")
    post "/api/push/subscriptions", params: {
      subscription: { endpoint: url, expirationTime: nil, keys: { p256dh: p256dh, auth: auth } }
    }, headers: headers, as: :json
  end

  def add_habit(user, name, time, **attrs)
    user.habits.create!(name: name, reminder_time: time, **attrs)
  end

  # Runs the block with the push service replaced, returning the decoded payloads.
  def capture_pushes(error: nil)
    sent = []
    fake = lambda do |**args|
      sent << args.merge(payload: JSON.parse(args[:message]))
      raise error if error
    end
    WebPush.stub(:payload_send, fake) { yield }
    sent
  end

  def notify(user)
    HabitPushNotifier.new(user).call
  end

  test "every push route requires a signed-in user" do
    get "/api/push/vapid-public-key"
    assert_response :unauthorized
    subscribe({})
    assert_response :unauthorized
    delete "/api/push/subscriptions", params: { endpoint: endpoint }, as: :json
    assert_response :unauthorized
    post "/api/push/test"
    assert_response :unauthorized
    assert_equal 0, PushSubscription.count
  end

  test "public key is served when configured and 503 otherwise" do
    headers, = register("Asha")
    get "/api/push/vapid-public-key", headers: headers
    assert_response :service_unavailable
    assert_match(/not configured/, json["error"])

    configure_vapid
    get "/api/push/vapid-public-key", headers: headers
    assert_response :ok
    assert_equal({ "public_key" => ENV["VAPID_PUBLIC_KEY"] }, json)
  end

  test "subscribing twice with one endpoint updates the same row" do
    headers, user = register("Bina")
    subscribe(headers)
    assert_response :created
    user.push_subscriptions.first.update!(active: false)

    subscribe(headers, p256dh: "new-key")
    assert_response :created
    assert_equal 1, PushSubscription.count
    assert_equal ["new-key", true], user.push_subscriptions.first.values_at(:p256dh, :active)
  end

  test "rejects endpoints that are not public https URLs and missing keys" do
    headers, = register("Chitra")
    ["http://push.example.com/a", "https://localhost/a", "https://127.0.0.1/a", "https://[::1]/a",
     "https://push.example.com:8443/a", "not a url", ""].each do |url|
      subscribe(headers, url: url)
      assert_response :unprocessable_entity, "should reject #{url.inspect}"
    end
    subscribe(headers, auth: nil)
    assert_response :unprocessable_entity
    assert_equal 0, PushSubscription.count
  end

  test "a user cannot see or delete another user's subscription" do
    configure_vapid
    owner_headers, owner = register("Deepa")
    other_headers, other = register("Esha")
    subscribe(owner_headers)

    delete "/api/push/subscriptions", params: { endpoint: endpoint }, headers: other_headers, as: :json
    assert_response :not_found
    assert_equal 1, owner.push_subscriptions.count
    assert_empty other.push_subscriptions

    pushes = capture_pushes { post "/api/push/test", headers: other_headers }
    assert_response :unprocessable_entity
    assert_empty pushes, "the other user's test must not reach the owner's device"

    delete "/api/push/subscriptions", params: { endpoint: endpoint }, headers: owner_headers, as: :json
    assert_response :ok
    assert_equal 0, PushSubscription.count
  end

  test "a shared browser belongs to whoever subscribed last" do
    first_headers, first = register("Farah")
    second_headers, second = register("Gita")
    subscribe(first_headers)
    subscribe(second_headers)
    assert_empty first.push_subscriptions.reload
    assert_equal [endpoint], second.push_subscriptions.pluck(:endpoint)
  end

  test "test notification works with keys and fails cleanly without them" do
    headers, = register("Hema")
    subscribe(headers)
    pushes = capture_pushes { post "/api/push/test", headers: headers }
    assert_response :service_unavailable
    assert_empty pushes

    configure_vapid
    pushes = capture_pushes { post "/api/push/test", headers: headers }
    assert_response :ok
    assert_equal({ "sent" => 1, "failed" => 0 }, json)
    assert_equal %w[title body icon badge url tag], pushes.first[:payload].keys

    # The stored keys are not real, so real encryption fails before any request is made.
    post "/api/push/test", headers: headers
    assert_response :bad_gateway
  end

  test "groups due habits and leaves out done, later, unscheduled and untimed ones" do
    configure_vapid
    travel_to Time.zone.local(2027, 1, 4, 9, 0) do
      headers, user = register("Isha")
      subscribe(headers)
      add_habit(user, "Read", "09:00")
      add_habit(user, "Walk", "07:30")
      add_habit(user, "Gym", "18:00")
      add_habit(user, "Stretch", nil)
      add_habit(user, "Swim", "07:00", weekdays: [(Date.current.wday + 1) % 7])
      done = add_habit(user, "Yoga", "06:00")
      done.habit_completions.create!(user: user, completed_on: Date.current)

      pushes = capture_pushes { assert_equal :sent, notify(user) }
      assert_equal 1, pushes.size
      assert_equal "You have 2 habits left: Walk, Read", pushes.first[:payload]["body"]
      assert_equal "/habits", pushes.first[:payload]["url"]
      assert_equal 15.hours.to_i - 1, pushes.first[:ttl]
    end
  end

  test "does not repeat a reminder until another habit is due or the next day" do
    configure_vapid
    travel_to Time.zone.local(2027, 1, 4, 8, 0)
    headers, user = register("Jaya")
    subscribe(headers)
    walk = add_habit(user, "Walk", "08:00")
    add_habit(user, "Read", "09:00")

    pushes = capture_pushes do
      assert_equal :sent, notify(user)
      assert_equal :already_notified, notify(user)

      travel_to Time.zone.local(2027, 1, 4, 9, 5)
      assert_equal :sent, notify(user)
      walk.habit_completions.create!(user: user, completed_on: Date.current)
      assert_equal :already_notified, notify(User.find(user.id)), "finishing one habit must not notify again"

      travel_to Time.zone.local(2027, 1, 5, 8, 0)
      assert_equal :sent, notify(User.find(user.id))
    end
    assert_equal ["You have 1 habit left: Walk", "You have 2 habits left: Walk, Read", "You have 1 habit left: Walk"],
                 pushes.map { |push| push[:payload]["body"] }

    walk.destroy!
    assert_empty HabitPushDelivery.where(habit_id: walk.id)
  end

  test "gone subscriptions are switched off, temporary failures are retried" do
    configure_vapid
    travel_to Time.zone.local(2027, 1, 4, 8, 0)
    headers, user = register("Kavya")
    add_habit(user, "Walk", "08:00")
    gone = PushResponse.new("", "410")

    [WebPush::ExpiredSubscription, WebPush::InvalidSubscription].each do |error|
      subscribe(headers)
      capture_pushes(error: error.new(gone, "push.example.com")) { assert_equal :failed, notify(user) }
      assert_equal false, user.push_subscriptions.first.active
      assert_equal :no_devices, notify(user)
    end

    subscribe(headers)
    capture_pushes(error: Net::OpenTimeout.new) { assert_equal :failed, notify(user) }
    assert_equal true, user.push_subscriptions.first.active
    capture_pushes { assert_equal :sent, notify(user) }
  end

  test "the rake task reminds every user and survives missing keys" do
    Rails.application.load_tasks unless Rake::Task.task_defined?("push:send_due_habit_reminders")
    task = Rake::Task["push:send_due_habit_reminders"]

    travel_to Time.zone.local(2027, 1, 4, 8, 0)
    %w[Leela Mira].each do |name|
      headers, user = register(name)
      subscribe(headers, url: endpoint(name))
      add_habit(user, "Walk", "08:00")
    end

    task.reenable
    output, = capture_io { task.invoke }
    assert_match(/Push skipped: set VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT/, output)
    assert_equal 0, HabitPushNotifier.notify_all

    configure_vapid
    task.reenable
    pushes = capture_pushes { output, = capture_io { task.invoke } }
    assert_match(/sent to 2 user/, output)
    assert_equal [endpoint("Leela"), endpoint("Mira")], pushes.map { |push| push[:endpoint] }.sort
  end

  test "the scheduler endpoint needs its secret and sends each reminder once" do
    path = "/api/push/send-due-reminders"
    cron = { "Authorization" => "Bearer cron-secret" }
    travel_to Time.zone.local(2027, 1, 4, 17, 55)
    headers, user = register("Nila")
    subscribe(headers)
    add_habit(user, "Walk", "18:00")

    post path, headers: { "Authorization" => "Bearer " }
    assert_response :service_unavailable, "an unset secret must never let anyone in"

    ENV["CRON_SECRET"] = "cron-secret"
    post path, headers: cron
    assert_response :service_unavailable, "push keys are still missing"

    configure_vapid
    pushes = capture_pushes do
      [{}, { "Authorization" => "Bearer wrong" }, headers].each do |bad|
        post path, headers: bad
        assert_response :unauthorized
      end

      counts = [[17, 55], [18, 0], [18, 5]].map do |hour, minute|
        travel_to Time.zone.local(2027, 1, 4, hour, minute)
        post path, headers: cron
        assert_response :ok
        json["users_notified"]
      end
      assert_equal [0, 1, 0], counts
    end
    assert_equal 1, pushes.size
  end
end
