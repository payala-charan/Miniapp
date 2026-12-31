Rails.application.routes.draw do
  # Health check used by the hosting platform
  get "up", to: "rails/health#show", as: :rails_health_check

  # Root URL: this is an API-only app, so return a small JSON status instead of
  # a 404 RoutingError when someone (or a health check) visits "/".
  root to: ->(_env) {
    [ 200, { "content-type" => "application/json" },
      [ { status: "ok", app: "Trackit API" }.to_json ] ]
  }

  namespace :api do
    post "auth/register", to: "auth#register"
    post "auth/login", to: "auth#login"
    post "auth/google", to: "auth#google"
    post "auth/google/link", to: "auth#google_link"
    get "auth/me", to: "auth#me"

    get "dashboard", to: "dashboard#show"
    get "reminders", to: "reminders#show"
    get "search", to: "search#show"

    get "push/vapid-public-key", to: "push#vapid_public_key"
    post "push/subscriptions", to: "push#subscribe"
    delete "push/subscriptions", to: "push#unsubscribe"
    post "push/test", to: "push#test"
    post "push/send-due-reminders", to: "push#send_due_reminders"

    get "analytics/expenses", to: "analytics#expenses"
    get "analytics/compare", to: "analytics#compare"

    resources :expenses, only: %i[index show create update destroy] do
      collection do
        get :export
      end
    end

    resources :documents, only: %i[index show create update destroy] do
      member do
        get :download
      end
    end

    resources :notes, only: %i[index show create update destroy]

    resources :habits, only: %i[index show create update destroy] do
      collection do
        get :analytics
        get :heatmap
      end
      member do
        post :complete
        delete :uncomplete
        get :proof_photo
      end
    end

    resources :accounts, only: %i[index show create] do
      member do
        post :invite
        patch "members/:user_id", action: :update_member
        delete "members/:user_id", action: :remove_member
      end

      resources :recurring_transactions, only: %i[index create update destroy]
      resources :budgets, only: %i[index create update destroy]

      resource :balance_threshold, only: [:show] do
        put :upsert, path: ""
      end
    end
  end
end
