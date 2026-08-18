output "resource_group_name" { value = azurerm_resource_group.main.name }
output "cluster_name" { value = azurerm_kubernetes_cluster.main.name }
output "acr_login_server" { value = azurerm_container_registry.main.login_server }
output "oidc_issuer_url" { value = azurerm_kubernetes_cluster.main.oidc_issuer_url }
output "monitor_workspace_id" { value = azurerm_monitor_workspace.main.id }
output "grafana_endpoint" { value = var.enable_grafana ? azurerm_dashboard_grafana.main[0].endpoint : null }
