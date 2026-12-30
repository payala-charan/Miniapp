# Sends one payload to every active device of a user through Web Push.
class PushSender
  ENV_KEYS = %w[VAPID_PUBLIC_KEY VAPID_PRIVATE_KEY VAPID_SUBJECT].freeze
  ICON = "/pwa-192x192.png".freeze
  BADGE = "/badge-96x96.png".freeze

  Result = Struct.new(:sent, :failed, keyword_init: true)

  class << self
    def missing_config
      ENV_KEYS.select { |key| ENV[key].blank? }
    end

    def configured?
      missing_config.empty?
    end

    def public_key
      ENV["VAPID_PUBLIC_KEY"]
    end

    def deliver(user, title:, body:, url: "/", tag: "trackit", ttl: 1.hour)
      message = { title: title, body: body, icon: ICON, badge: BADGE, url: url, tag: tag }.to_json
      outcomes = user.push_subscriptions.active.map { |subscription| send_to(subscription, message, ttl) }
      Result.new(sent: outcomes.count(true), failed: outcomes.count(false))
    end

    private

    # Never raises: one bad device must not stop the others.
    def send_to(subscription, message, ttl)
      WebPush.payload_send(
        message: message,
        endpoint: subscription.endpoint,
        p256dh: subscription.p256dh,
        auth: subscription.auth,
        vapid: {
          subject: ENV["VAPID_SUBJECT"],
          public_key: ENV["VAPID_PUBLIC_KEY"],
          private_key: ENV["VAPID_PRIVATE_KEY"]
        },
        ttl: ttl.to_i,
        urgency: "high",
        open_timeout: 5,
        read_timeout: 10
      )
      true
    rescue WebPush::ExpiredSubscription, WebPush::InvalidSubscription
      # 410 / 404: the browser dropped this subscription for good.
      subscription.update_columns(active: false, updated_at: Time.current)
      false
    rescue StandardError => e
      # Only the status is logged, because the full message can hold the endpoint.
      status = e.is_a?(WebPush::ResponseError) ? " (HTTP #{e.response.code})" : ""
      Rails.logger.error("[push] subscription #{subscription.id} failed: #{e.class}#{status}")
      false
    end
  end
end
