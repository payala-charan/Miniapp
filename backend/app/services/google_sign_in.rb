# Finds, creates or links the user behind a verified GoogleIdToken::Identity.
class GoogleSignIn
  class Error < StandardError; end
  # The email belongs to a password account that isn't connected to Google yet.
  class LinkRequired < Error; end
  # The email belongs to a user connected to a different Google account.
  class AccountConflict < Error; end
  class WrongPassword < Error; end

  class << self
    def call(identity)
      find(identity) || create(identity)
    rescue ActiveRecord::RecordNotUnique, ActiveRecord::RecordInvalid
      # A simultaneous request may have created the same user first.
      find(identity) || raise
    end

    # Registration doesn't verify emails, so a matching address alone doesn't show
    # that both accounts have the same owner. The account's password does.
    def link(identity, password)
      linked = User.find_by(google_uid: identity.uid)
      return linked if linked

      user = User.find_by(email: identity.email)
      raise WrongPassword unless user&.authenticate(password)
      raise AccountConflict if user.google_uid.present?

      user.update!(google_uid: identity.uid)
      user
    end

    private

    # Google's uid never changes, unlike the email, so it is what identifies a user.
    def find(identity)
      user = User.find_by(google_uid: identity.uid)
      return user if user

      existing = User.find_by(email: identity.email)
      return unless existing

      raise existing.google_uid.present? ? AccountConflict : LinkRequired
    end

    def create(identity)
      User.create!(
        google_uid: identity.uid,
        email: identity.email,
        name: display_name(identity),
        # Nobody knows this password, so password login stays closed for this user.
        password: SecureRandom.base58(48)
      )
    end

    def display_name(identity)
      name = identity.name.length >= 2 ? identity.name : identity.email
      name.first(80)
    end
  end
end
