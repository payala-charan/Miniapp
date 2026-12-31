module Api
  class AuthController < ApplicationController
    before_action :authenticate_user!, only: [:me]

    rescue_from GoogleIdToken::Error, GoogleSignIn::Error, with: :render_google_error

    def register
      user = User.new(register_params)

      if user.save
        send_welcome_email(user)
        token = JsonWebToken.encode(user_id: user.id)
        render json: auth_payload(user, token), status: :created
      else
        render json: { errors: user.errors.full_messages }, status: :unprocessable_entity
      end
    end

    def login
      user = User.find_by(email: login_params[:email].to_s.strip.downcase)

      if user&.authenticate(login_params[:password])
        token = JsonWebToken.encode(user_id: user.id)
        render json: auth_payload(user, token), status: :ok
      else
        render json: { error: "Invalid email or password" }, status: :unauthorized
      end
    end

    # The parameter is called id_token so that the log filter for "token" hides it.
    def google
      user = GoogleSignIn.call(GoogleIdToken.verify(params.require(:id_token)))
      send_welcome_email(user) if user.previously_new_record?
      render_google_session(user, status: user.previously_new_record? ? :created : :ok)
    rescue ActiveRecord::ActiveRecordError => e
      render_google_database_error(e)
    end

    def google_link
      identity = GoogleIdToken.verify(params.require(:id_token))
      user = GoogleSignIn.link(identity, params.require(:password).to_s)
      render_google_session(user, status: :ok)
    rescue ActiveRecord::ActiveRecordError => e
      render_google_database_error(e)
    end

    def me
      render json: {
        user: serialize_user(current_user),
        accounts: serialize_accounts(current_user)
      }, status: :ok
    end

    private

    GOOGLE_ERRORS = {
      GoogleIdToken::NotConfigured => [ :service_unavailable, "google_unavailable", "Google sign-in is not available right now." ],
      GoogleIdToken::KeysUnavailable => [ :service_unavailable, "google_unavailable", "We couldn't reach Google to check your sign-in. Please try again." ],
      GoogleIdToken::Expired => [ :unauthorized, "google_token_expired", "Your Google sign-in has expired. Please try again." ],
      GoogleIdToken::Invalid => [ :unauthorized, "google_token_invalid", "Google sign-in could not be verified. Please try again." ],
      GoogleIdToken::EmailNotVerified => [ :forbidden, "google_email_unverified", "Your Google email address is not verified. Verify it with Google, then try again." ],
      GoogleSignIn::LinkRequired => [ :conflict, "google_link_required", "An account with this email already exists. Enter its password to connect Google." ],
      GoogleSignIn::AccountConflict => [ :conflict, "google_account_conflict", "This email is already connected to a different Google account." ],
      GoogleSignIn::WrongPassword => [ :unauthorized, "invalid_password", "Incorrect password" ]
    }.freeze
    private_constant :GOOGLE_ERRORS

    # The user is already saved, so a queue problem must not fail the request.
    def send_welcome_email(user)
      WelcomeEmailJob.perform_later(user)
    rescue StandardError => e
      Rails.logger.error("[welcome email] could not be queued for user #{user.id}: #{e.class}")
    end

    def render_google_session(user, status:)
      Rails.logger.info("Google sign-in succeeded for user #{user.id}")
      render json: auth_payload(user, JsonWebToken.encode(user_id: user.id)), status: status
    end

    def render_google_error(error)
      status, code, message = GOOGLE_ERRORS.fetch(error.class)
      Rails.logger.warn("Google sign-in stopped: #{code} (#{error.message})")
      render json: { error: message, code: code }, status: status
    end

    # Database messages can contain the user's details, so only the class is logged.
    def render_google_database_error(error)
      Rails.logger.error("Google sign-in failed: #{error.class}")
      render json: { error: "We couldn't complete your Google sign-in. Please try again." }, status: :internal_server_error
    end

    def register_params
      params.require(:user).permit(:name, :email, :password, :password_confirmation, :currency)
    end

    def login_params
      params.require(:user).permit(:email, :password)
    end

    def auth_payload(user, token)
      {
        token: token,
        user: serialize_user(user),
        accounts: serialize_accounts(user)
      }
    end

    def serialize_user(user)
      {
        id: user.id,
        name: user.name,
        email: user.email,
        currency: user.currency,
        created_at: user.created_at
      }
    end

    def serialize_accounts(user)
      user.account_memberships.includes(:account).map do |membership|
        {
          id: membership.account.id,
          name: membership.account.name,
          account_type: membership.account.account_type,
          role: membership.role,
          owner_id: membership.account.owner_id
        }
      end
    end
  end
end
