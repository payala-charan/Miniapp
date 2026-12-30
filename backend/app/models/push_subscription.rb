# One browser or installed app that agreed to receive Web Push for a user.
class PushSubscription < ApplicationRecord
  belongs_to :user

  scope :active, -> { where(active: true) }

  validates :endpoint, presence: true, uniqueness: true, length: { maximum: 2048 }
  validates :p256dh, :auth, presence: true, length: { maximum: 255 }
  validate :endpoint_must_be_public_https_url, if: -> { endpoint.present? }

  # The endpoint identifies a browser, not a person. If someone else signs in on
  # the same browser and subscribes, the row moves to them so the previous user's
  # habits stop appearing there.
  def self.upsert_for(user, endpoint:, p256dh:, auth:, user_agent: nil)
    retried = false
    begin
      subscription = find_or_initialize_by(endpoint: endpoint.to_s)
      subscription.update(user: user, p256dh: p256dh, auth: auth, user_agent: user_agent&.first(255), active: true)
      subscription
    rescue ActiveRecord::RecordNotUnique
      raise if retried

      retried = true
      retry
    end
  end

  private

  # The server posts to this URL, so refuse obvious internal targets.
  def endpoint_must_be_public_https_url
    uri = URI.parse(endpoint)
    host = uri.hostname.to_s
    return if endpoint.start_with?("https://") && uri.port == 443 && host.include?(".") && !ip_address?(host)

    errors.add(:endpoint, "must be a public https:// URL")
  rescue URI::InvalidURIError
    errors.add(:endpoint, "must be a public https:// URL")
  end

  def ip_address?(host)
    IPAddr.new(host).present?
  rescue IPAddr::Error
    false
  end
end
