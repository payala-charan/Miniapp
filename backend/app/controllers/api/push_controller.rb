module Api
  class PushController < ApplicationController
    before_action :authenticate_user!
    before_action :require_push_config, only: %i[vapid_public_key test]

    def vapid_public_key
      render json: { public_key: PushSender.public_key }, status: :ok
    end

    def subscribe
      subscription = PushSubscription.upsert_for(current_user, **subscription_attributes)

      if subscription.errors.empty?
        render json: { subscription: { id: subscription.id, active: subscription.active } }, status: :created
      else
        render json: { errors: subscription.errors.full_messages }, status: :unprocessable_entity
      end
    end

    def unsubscribe
      subscription = current_user.push_subscriptions.find_by(endpoint: params.require(:endpoint).to_s)
      return render json: { error: "Subscription not found" }, status: :not_found unless subscription

      subscription.destroy!
      render json: { message: "Notifications turned off on this device" }, status: :ok
    end

    def test
      unless current_user.push_subscriptions.active.exists?
        return render json: { error: "Enable notifications on a device first." }, status: :unprocessable_entity
      end

      result = PushSender.deliver(
        current_user,
        title: "Trackit",
        body: "Notifications are working. Your habit reminders will look like this.",
        url: "/settings",
        tag: "trackit-test"
      )

      if result.sent.positive?
        render json: { sent: result.sent, failed: result.failed }, status: :ok
      else
        render json: { error: "The push service did not accept the notification. Disable and enable notifications, then try again." },
               status: :bad_gateway
      end
    end

    private

    def require_push_config
      return if PushSender.configured?

      Rails.logger.warn("[push] not configured, missing #{PushSender.missing_config.join(', ')}")
      render json: { error: "Push notifications are not configured on the server." }, status: :service_unavailable
    end

    # Accepts the browser's PushSubscription.toJSON() shape.
    def subscription_attributes
      raw = params.require(:subscription).permit(:endpoint, keys: %i[p256dh auth])
      {
        endpoint: raw[:endpoint],
        p256dh: raw.dig(:keys, :p256dh),
        auth: raw.dig(:keys, :auth),
        user_agent: request.user_agent
      }
    end
  end
end
