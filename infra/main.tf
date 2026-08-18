resource "random_string" "suffix" {
  length  = 5
  special = false
  upper   = false
}

locals {
  name = "${var.prefix}-${var.environment}"
  tags = merge(var.tags, { environment = var.environment, workload = "reliability-api" })
}

resource "azurerm_resource_group" "main" {
  name     = "rg-${local.name}"
  location = var.location
  tags     = local.tags
}

resource "azurerm_virtual_network" "main" {
  name                = "vnet-${local.name}"
  location            = var.location
  resource_group_name = azurerm_resource_group.main.name
  address_space       = ["10.40.0.0/16"]
  tags                = local.tags
}

resource "azurerm_subnet" "aks" {
  name                 = "snet-aks"
  resource_group_name  = azurerm_resource_group.main.name
  virtual_network_name = azurerm_virtual_network.main.name
  address_prefixes     = ["10.40.0.0/20"]
}

resource "azurerm_log_analytics_workspace" "main" {
  name                = "law-${local.name}"
  location            = var.location
  resource_group_name = azurerm_resource_group.main.name
  sku                 = "PerGB2018"
  retention_in_days   = 30
  daily_quota_gb      = 1
  tags                = local.tags
}

resource "azurerm_monitor_workspace" "main" {
  name                = "amw-${local.name}"
  location            = var.location
  resource_group_name = azurerm_resource_group.main.name
  tags                = local.tags
}

resource "azurerm_monitor_data_collection_endpoint" "prometheus" {
  name                          = "MSProm-${var.location}-${local.name}"
  resource_group_name           = azurerm_resource_group.main.name
  location                      = var.location
  kind                          = "Linux"
  public_network_access_enabled = true
  tags                          = local.tags
}

resource "azurerm_container_registry" "main" {
  name                = replace("acr${var.prefix}${var.environment}${random_string.suffix.result}", "-", "")
  resource_group_name = azurerm_resource_group.main.name
  location            = var.location
  # Compact baseline: authenticated public data endpoint. Private Link/DNS is an enterprise-network extension.
  sku                           = "Standard"
  admin_enabled                 = false
  public_network_access_enabled = true
  tags                          = local.tags
}

resource "azurerm_kubernetes_cluster" "main" {
  name                = "aks-${local.name}"
  location            = var.location
  resource_group_name = azurerm_resource_group.main.name
  dns_prefix          = local.name
  kubernetes_version  = var.kubernetes_version
  sku_tier            = var.environment == "prod" ? "Standard" : "Free"

  private_cluster_enabled           = var.private_cluster_enabled
  local_account_disabled            = true
  oidc_issuer_enabled               = true
  workload_identity_enabled         = true
  azure_policy_enabled              = true
  role_based_access_control_enabled = true

  api_server_access_profile {
    authorized_ip_ranges = var.private_cluster_enabled ? null : var.authorized_ip_ranges
  }

  default_node_pool {
    name                         = "system"
    vm_size                      = var.system_vm_size
    os_sku                       = "AzureLinux"
    zones                        = ["1", "2", "3"]
    vnet_subnet_id               = azurerm_subnet.aks.id
    only_critical_addons_enabled = true
    auto_scaling_enabled         = true
    min_count                    = var.environment == "prod" ? 3 : 1
    max_count                    = 5
    max_pods                     = 50
    upgrade_settings { max_surge = "33%" }
  }

  identity { type = "SystemAssigned" }
  microsoft_defender { log_analytics_workspace_id = azurerm_log_analytics_workspace.main.id }
  oms_agent {
    log_analytics_workspace_id      = azurerm_log_analytics_workspace.main.id
    msi_auth_for_monitoring_enabled = true
  }
  monitor_metrics {
    annotations_allowed = null
    labels_allowed      = null
  }
  network_profile {
    network_plugin      = "azure"
    network_plugin_mode = "overlay"
    network_data_plane  = "cilium"
    network_policy      = "cilium"
    load_balancer_sku   = "standard"
    outbound_type       = "loadBalancer"
    service_cidr        = "10.41.0.0/16"
    dns_service_ip      = "10.41.0.10"
    pod_cidr            = "10.42.0.0/16"
  }
  maintenance_window_auto_upgrade {
    frequency   = "Weekly"
    interval    = 1
    duration    = 4
    day_of_week = "Sunday"
    start_time  = "18:00"
    utc_offset  = "+00:00"
  }
  maintenance_window_node_os {
    frequency   = "Weekly"
    interval    = 1
    duration    = 4
    day_of_week = "Monday"
    start_time  = "18:00"
    utc_offset  = "+00:00"
  }
  lifecycle {
    precondition {
      condition     = var.environment != "prod" || var.private_cluster_enabled
      error_message = "prod requires a private cluster."
    }
    precondition {
      condition     = var.environment != "prod" || var.sre_alert_email != null
      error_message = "prod requires sre_alert_email so SLO alerts have a notification receiver."
    }
  }
  tags = local.tags
}

resource "azurerm_kubernetes_cluster_node_pool" "workload" {
  name                  = "apps"
  kubernetes_cluster_id = azurerm_kubernetes_cluster.main.id
  vm_size               = var.workload_vm_size
  os_sku                = "AzureLinux"
  mode                  = "User"
  zones                 = ["1", "2", "3"]
  vnet_subnet_id        = azurerm_subnet.aks.id
  auto_scaling_enabled  = true
  min_count             = var.environment == "prod" ? 3 : 1
  max_count             = 10
  max_pods              = 50
  node_labels           = { workload = "apps" }
  upgrade_settings { max_surge = "33%" }
  tags = local.tags
}

resource "azurerm_role_assignment" "acr_pull" {
  scope                = azurerm_container_registry.main.id
  role_definition_name = "AcrPull"
  principal_id         = azurerm_kubernetes_cluster.main.kubelet_identity[0].object_id
}

resource "azurerm_monitor_data_collection_rule" "prometheus" {
  name                        = "MSProm-${var.location}-${local.name}"
  resource_group_name         = azurerm_resource_group.main.name
  location                    = var.location
  kind                        = "Linux"
  data_collection_endpoint_id = azurerm_monitor_data_collection_endpoint.prometheus.id
  destinations {
    monitor_account {
      monitor_account_id = azurerm_monitor_workspace.main.id
      name               = "MonitoringAccount1"
    }
  }
  data_flow {
    streams      = ["Microsoft-PrometheusMetrics"]
    destinations = ["MonitoringAccount1"]
  }
  data_sources {
    prometheus_forwarder {
      streams = ["Microsoft-PrometheusMetrics"]
      name    = "PrometheusDataSource"
    }
  }
  description = "Route AKS metrics addon Prometheus data to the Azure Monitor workspace."
  tags        = local.tags
}

resource "azurerm_monitor_data_collection_rule_association" "prometheus" {
  name                    = "MSProm-${var.location}-${local.name}"
  target_resource_id      = azurerm_kubernetes_cluster.main.id
  data_collection_rule_id = azurerm_monitor_data_collection_rule.prometheus.id
  description             = "AKS managed Prometheus collection association."
}

resource "azurerm_monitor_action_group" "sre" {
  name                = "ag-${local.name}-sre"
  resource_group_name = azurerm_resource_group.main.name
  short_name          = var.environment == "prod" ? "sreprod" : "sredev"
  dynamic "email_receiver" {
    for_each = var.sre_alert_email == null ? [] : [var.sre_alert_email]
    content {
      name          = "sre-oncall"
      email_address = email_receiver.value
    }
  }
  tags = local.tags
}

resource "azurerm_monitor_alert_prometheus_rule_group" "slo" {
  name                = "prg-${local.name}-slo"
  location            = var.location
  resource_group_name = azurerm_resource_group.main.name
  cluster_name        = azurerm_kubernetes_cluster.main.name
  description         = "Reliability API SLO recording and burn-rate alerts."
  rule_group_enabled  = true
  interval            = "PT1M"
  scopes              = [azurerm_monitor_workspace.main.id]

  rule {
    enabled    = true
    expression = "sum(rate(reliability_api_requests_total[5m]))"
    record     = "job:reliability_api_requests:rate5m"
    labels     = { service = "reliability-api" }
  }
  rule {
    enabled    = true
    expression = "sum(rate(reliability_api_failures_total[5m])) / clamp_min(sum(rate(reliability_api_requests_total[5m])), 0.001)"
    record     = "job:reliability_api_errors:ratio_rate5m"
    labels     = { service = "reliability-api" }
  }
  rule {
    alert      = "ReliabilityApiHighErrorBudgetBurn"
    enabled    = true
    expression = "job:reliability_api_errors:ratio_rate5m > (14.4 * 0.001)"
    for        = "PT5M"
    severity   = 1
    action { action_group_id = azurerm_monitor_action_group.sre.id }
    alert_resolution {
      auto_resolved   = true
      time_to_resolve = "PT10M"
    }
    annotations = {
      summary     = "Reliability API fast error-budget burn"
      runbook_url = "https://github.com/aan11880-hash/azure-aks-sre-portfolio/blob/main/ops/runbooks/high-error-rate.md"
    }
    labels = { service = "reliability-api", severity = "page" }
  }
  rule {
    alert      = "ReliabilityApiSlowResponses"
    enabled    = true
    expression = "histogram_quantile(0.95, sum by (le) (rate(reliability_api_request_duration_seconds_bucket[10m]))) > 0.25"
    for        = "PT10M"
    severity   = 2
    action { action_group_id = azurerm_monitor_action_group.sre.id }
    alert_resolution {
      auto_resolved   = true
      time_to_resolve = "PT10M"
    }
    annotations = {
      summary     = "Reliability API p95 latency exceeds 250ms"
      runbook_url = "https://github.com/aan11880-hash/azure-aks-sre-portfolio/blob/main/ops/runbooks/high-latency.md"
    }
    labels = { service = "reliability-api", severity = "ticket" }
  }
  tags = local.tags
}

resource "azurerm_dashboard_grafana" "main" {
  count                         = var.enable_grafana ? 1 : 0
  name                          = "grafana-${local.name}"
  resource_group_name           = azurerm_resource_group.main.name
  location                      = var.location
  grafana_major_version         = "11"
  api_key_enabled               = false
  public_network_access_enabled = false
  identity { type = "SystemAssigned" }
  azure_monitor_workspace_integrations { resource_id = azurerm_monitor_workspace.main.id }
  tags = local.tags
}

resource "azurerm_role_assignment" "grafana_reader" {
  count                = var.enable_grafana ? 1 : 0
  scope                = azurerm_monitor_workspace.main.id
  role_definition_name = "Monitoring Data Reader"
  principal_id         = azurerm_dashboard_grafana.main[0].identity[0].principal_id
}

resource "azurerm_monitor_diagnostic_setting" "aks" {
  name                       = "aks-control-plane"
  target_resource_id         = azurerm_kubernetes_cluster.main.id
  log_analytics_workspace_id = azurerm_log_analytics_workspace.main.id
  enabled_log { category_group = "audit" }
  enabled_metric { category = "AllMetrics" }
}
