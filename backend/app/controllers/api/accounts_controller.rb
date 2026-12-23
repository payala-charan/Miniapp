module Api
  class AccountsController < ApplicationController
    before_action :authenticate_user!
    before_action :set_account, only: %i[show invite update_member remove_member]
    before_action :ensure_owner!, only: %i[invite update_member]

    def index
      accounts = current_user.accounts
                             .includes(:balance_threshold, account_memberships: :user)
                             .order(:id)

      render json: {
        accounts: accounts.map { |account| serialize_account(account) }
      }, status: :ok
    end

    def show
      render json: { account: serialize_account(@account) }, status: :ok
    end

    def create
      account = current_user.owned_accounts.build(account_params)

      ActiveRecord::Base.transaction do
        account.save!
        account.account_memberships.create!(user: current_user, role: "owner")
      end

      render json: { account: serialize_account(account.reload) }, status: :created
    rescue ActiveRecord::RecordInvalid => e
      render json: { errors: e.record.errors.full_messages }, status: :unprocessable_entity
    end

    def invite
      email = params[:email].to_s.strip.downcase
      role = params[:role].presence || "editor"

      unless %w[editor viewer].include?(role)
        return render json: { error: "Role must be editor or viewer" }, status: :unprocessable_entity
      end

      invitee = User.find_by(email: email)
      unless invitee
        return render json: { error: "No registered user found with email #{email}" }, status: :not_found
      end

      if @account.account_memberships.exists?(user_id: invitee.id)
        return render json: { error: "#{invitee.name} is already a member of this account" }, status: :unprocessable_entity
      end

      @account.update!(account_type: "shared") if @account.account_type == "personal"
      @account.account_memberships.create!(user: invitee, role: role)

      render json: {
        message: "#{invitee.name} added as #{role}",
        account: serialize_account(@account.reload)
      }, status: :created
    end

    def update_member
      membership = @account.account_memberships.find_by!(user_id: params[:user_id])

      if membership.user_id == @account.owner_id
        return render json: { error: "Cannot change the account owner's role" }, status: :unprocessable_entity
      end

      role = params[:role].to_s
      unless %w[editor viewer].include?(role)
        return render json: { error: "Role must be editor or viewer" }, status: :unprocessable_entity
      end

      membership.update!(role: role)
      render json: { account: serialize_account(@account.reload) }, status: :ok
    end

    def remove_member
      target_user_id = params[:user_id].to_i
      membership = @account.account_memberships.find_by!(user_id: target_user_id)

      if target_user_id == @account.owner_id
        return render json: { error: "Account owner cannot be removed" }, status: :unprocessable_entity
      end

      unless @account.owned_by?(current_user) || target_user_id == current_user.id
        return render json: { error: "Only the account owner can remove other members" }, status: :forbidden
      end

      membership.destroy!
      render json: {
        message: "Member removed successfully",
        account: serialize_account(@account.reload)
      }, status: :ok
    end

    private

    def set_account
      @account = current_user.accounts.includes(:balance_threshold, account_memberships: :user).find(params[:id])
    end

    def ensure_owner!
      return if @account.owned_by?(current_user)

      render json: { error: "Only the account owner can manage sharing." }, status: :forbidden
    end

    def account_params
      params.require(:account).permit(:name, :account_type)
    end

    def serialize_account(account)
      {
        id: account.id,
        name: account.name,
        account_type: account.account_type,
        owner_id: account.owner_id,
        role: account.role_for(current_user),
        summary: account.financial_summary,
        balance_threshold: account.balance_threshold && {
          id: account.balance_threshold.id,
          minimum_balance: account.balance_threshold.minimum_balance.to_f,
          is_active: account.balance_threshold.is_active
        },
        members: account.account_memberships.map do |m|
          {
            user_id: m.user_id,
            name: m.user.name,
            email: m.user.email,
            role: m.role
          }
        end
      }
    end
  end
end
