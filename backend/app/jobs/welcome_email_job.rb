# Enqueued once, when a user is created. Runs outside the request, so EmailJS
# can neither slow down nor break a registration.
class WelcomeEmailJob < ApplicationJob
  queue_as :default

  discard_on ActiveJob::DeserializationError

  # Rails checks the handler declared last first, so TemporaryFailure must stay
  # below its parent class.
  discard_on(EmailjsService::Error) { |job, error| job.log_failure(error) }
  retry_on(EmailjsService::TemporaryFailure, wait: :polynomially_longer, attempts: 5) { |job, error| job.log_failure(error) }

  def perform(user)
    WelcomeEmailService.call(user)
    Rails.logger.info("[welcome email] sent to user #{user.id}")
  end

  def log_failure(error)
    Rails.logger.error("[welcome email] not sent to user #{arguments.first.id}: #{error.class.name.demodulize} (#{error.message})")
  end
end
