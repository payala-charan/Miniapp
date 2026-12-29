// Shows any balance or budget warning returned after saving a transaction.
export function showTransactionAlerts(toast, response) {
  if (response.threshold_alert?.triggered && response.threshold_alert?.should_notify) {
    toast.warning(response.threshold_alert.message, 6000);
  }
  if (response.budget_alert) {
    const show = response.budget_alert.status === "over" ? toast.error : toast.warning;
    show(response.budget_alert.message, 6000);
  }
}
