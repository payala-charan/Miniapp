require "net/http"

# Sends one email through EmailJS, using a template from the EmailJS dashboard.
# https://www.emailjs.com/docs/rest-api/send/
class EmailjsService
  class Error < StandardError; end
  class NotConfigured < Error; end
  # The email was certainly not sent, and trying again later may work.
  class TemporaryFailure < Error; end
  # EmailJS refused the request. Sending the same request again won't help.
  class Rejected < Error; end
  # The connection broke after the request may have been sent, so the email may
  # have gone out. Retrying could deliver it twice.
  class OutcomeUnknown < Error; end

  API_URL = URI("https://api.emailjs.com/api/v1.0/email/send").freeze
  ENV_KEYS = %w[EMAILJS_SERVICE_ID EMAILJS_PUBLIC_KEY EMAILJS_PRIVATE_KEY].freeze
  RETRYABLE_STATUSES = %w[429 500 503].freeze
  CONNECT_ERRORS = [ Net::OpenTimeout, SocketError, Errno::ECONNREFUSED, Errno::EHOSTUNREACH, Errno::ENETUNREACH ].freeze
  NETWORK_ERRORS = [ SystemCallError, Timeout::Error, OpenSSL::SSL::SSLError, IOError, Net::ProtocolError, Net::HTTPBadResponse ].freeze

  class << self
    # template_key names the environment variable that holds the template's ID.
    # Returns true, or raises one of the errors above.
    def deliver(template_key:, template_params:)
      missing = [ *ENV_KEYS, template_key ].select { |key| ENV[key].blank? }
      raise NotConfigured, "missing #{missing.join(', ')}" if missing.any?

      check(post(
        service_id: ENV.fetch("EMAILJS_SERVICE_ID"),
        template_id: ENV.fetch(template_key),
        user_id: ENV.fetch("EMAILJS_PUBLIC_KEY"),
        accessToken: ENV.fetch("EMAILJS_PRIVATE_KEY"),
        template_params: template_params
      ))
    end

    private

    def post(payload)
      Net::HTTP.start(API_URL.host, API_URL.port, use_ssl: true, open_timeout: 5, read_timeout: 15, write_timeout: 10) do |http|
        http.post(API_URL.request_uri, payload.to_json, "Content-Type" => "application/json")
      end
    rescue *CONNECT_ERRORS => e
      raise TemporaryFailure, e.class.name
    rescue *NETWORK_ERRORS => e
      raise OutcomeUnknown, e.class.name
    end

    def check(response)
      return true if response.code.start_with?("2")

      error = RETRYABLE_STATUSES.include?(response.code) ? TemporaryFailure : Rejected
      raise error, "HTTP #{response.code}: #{safe_reason(response.body)}"
    end

    # EmailJS explains refusals in plain text. The message ends up in the logs,
    # so the private key and any email address are taken out of it.
    def safe_reason(body)
      body.to_s.scrub.gsub(ENV.fetch("EMAILJS_PRIVATE_KEY"), "[FILTERED]").gsub(/\S+@\S+/, "[FILTERED]").squish.truncate(200)
    end
  end
end
