# Loads the nested account and blocks viewers from changing it.
module AccountScoped
  extend ActiveSupport::Concern

  included do
    before_action :authenticate_user!
    before_action :set_account
    before_action :ensure_can_edit!, except: :index
  end

  private

  def set_account
    @account = current_user.accounts.find(params[:account_id])
  end

  def ensure_can_edit!
    return if @account.editable_by?(current_user)

    render json: { error: "You have view-only access to this account." }, status: :forbidden
  end
end
