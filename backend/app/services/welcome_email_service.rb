# Sends the EmailJS Welcome Email to a newly registered user.
class WelcomeEmailService
  TEMPLATE_KEY = "EMAILJS_WELCOME_TEMPLATE_ID".freeze

  # Returns true, or raises an EmailjsService::Error.
  def self.call(user)
    # These keys must match the {{name}} and {{email}} variables in the template.
    EmailjsService.deliver(
      template_key: TEMPLATE_KEY,
      template_params: { name: user.name, email: user.email }
    )
  end
end
