Rails.application.routes.draw do
  # Health check used by the hosting platform
  get "up", to: "rails/health#show", as: :rails_health_check

  namespace :api do
    post "auth/register", to: "auth#register"
    post "auth/login", to: "auth#login"
    get "auth/me", to: "auth#me"

    get "dashboard", to: "dashboard#show"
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

      resource :balance_threshold, only: [:show] do
        put :upsert, path: ""
      end
    end
  end
end
