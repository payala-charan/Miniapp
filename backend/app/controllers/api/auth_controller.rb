module Api
  class AuthController < ApplicationController
    before_action :authenticate_user!, only: [:me]

    def register
      user = User.new(register_params)

      if user.save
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

    def me
      render json: {
        user: serialize_user(current_user),
        accounts: serialize_accounts(current_user)
      }, status: :ok
    end

    private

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
