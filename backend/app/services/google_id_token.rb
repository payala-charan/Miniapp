require "net/http"

# Verifies the ID token that Google's sign-in button hands to the browser.
# Nothing in the token may be trusted until this has accepted it.
class GoogleIdToken
  class Error < StandardError; end
  class NotConfigured < Error; end
  class KeysUnavailable < Error; end
  class Invalid < Error; end
  class Expired < Invalid; end
  class EmailNotVerified < Error; end

  Identity = Struct.new(:uid, :email, :name, keyword_init: true)

  KEYS_URL = URI("https://www.googleapis.com/oauth2/v3/certs").freeze
  KEYS_CACHE_KEY = "google_id_token/keys".freeze
  ISSUERS = [ "https://accounts.google.com", "accounts.google.com" ].freeze
  NETWORK_ERRORS = [ SocketError, SystemCallError, Timeout::Error, OpenSSL::SSL::SSLError, IOError, Net::ProtocolError ].freeze

  class << self
    def verify(token)
      client_id = ENV["GOOGLE_CLIENT_ID"].to_s.strip
      raise NotConfigured, "GOOGLE_CLIENT_ID is not set" if client_id.empty?

      claims, = JWT.decode(
        token.to_s, nil, true,
        algorithms: [ "RS256" ],
        jwks: method(:signing_keys),
        iss: ISSUERS, verify_iss: true,
        aud: client_id, verify_aud: true,
        required_claims: %w[sub exp]
      )

      build_identity(claims)
    rescue JWT::ExpiredSignature
      raise Expired, "Token has expired"
    rescue JWT::DecodeError => e
      raise Invalid, e.class.name
    end

    private

    def build_identity(claims)
      raise Invalid, "Missing subject" if claims["sub"].blank?
      raise EmailNotVerified, "Email is not verified" unless claims["email"].present? && claims["email_verified"].to_s == "true"

      Identity.new(
        uid: claims["sub"].to_s,
        email: claims["email"].to_s.strip.downcase,
        name: claims["name"].to_s.strip
      )
    end

    # Called by the JWT library, with invalidate: true when the token names a key
    # we don't have. Google rotates keys, so that can be genuine, but made-up key
    # names must not cause a request to Google every time.
    def signing_keys(options)
      cached = Rails.cache.read(KEYS_CACHE_KEY)
      max_age = options[:invalidate] ? 5.minutes : 1.hour
      return cached[:keys] if cached && cached[:fetched_at] > max_age.ago

      fetch_keys.tap do |keys|
        Rails.cache.write(KEYS_CACHE_KEY, { keys: keys, fetched_at: Time.current }, expires_in: 1.hour)
      end
    end

    def fetch_keys
      response = Net::HTTP.start(KEYS_URL.host, KEYS_URL.port, use_ssl: true, open_timeout: 5, read_timeout: 5) do |http|
        http.get(KEYS_URL.request_uri)
      end
      raise KeysUnavailable, "Google answered #{response.code}" unless response.is_a?(Net::HTTPSuccess)

      JSON.parse(response.body, symbolize_names: true)
    rescue JSON::ParserError, *NETWORK_ERRORS => e
      raise KeysUnavailable, e.class.name
    end
  end
end
