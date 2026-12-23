class User < ApplicationRecord
  has_secure_password

  has_many :owned_accounts, class_name: "Account", foreign_key: :owner_id, dependent: :destroy
  has_many :account_memberships, dependent: :destroy
  has_many :accounts, through: :account_memberships
  has_many :documents, dependent: :destroy
  has_many :notes, dependent: :destroy
  has_many :habits, dependent: :destroy
  has_many :habit_completions, dependent: :destroy

  before_validation :normalize_email

  validates :name, presence: true, length: { minimum: 2, maximum: 80 }
  validates :email,
            presence: true,
            uniqueness: { case_sensitive: false },
            format: { with: URI::MailTo::EMAIL_REGEXP }
  validates :password, length: { minimum: 6 }, if: -> { new_record? || password.present? }
  validates :currency, presence: true

  after_create :create_default_personal_account

  private

  def normalize_email
    self.email = email.to_s.strip.downcase
  end

  def create_default_personal_account
    account = owned_accounts.create!(
      name: "Personal Account",
      account_type: "personal"
    )
    account_memberships.create!(account: account, role: "owner")
  end
end
