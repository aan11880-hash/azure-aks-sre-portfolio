variable "prefix" {
  description = "Lowercase resource prefix."
  type        = string
  default     = "aks-sre-demo"
  validation {
    condition     = can(regex("^[a-z][a-z0-9-]{2,20}$", var.prefix))
    error_message = "prefix must be 3-21 lowercase letters, digits, or hyphens, starting with a letter."
  }
}
variable "location" {
  type    = string
  default = "japaneast"
}
variable "environment" {
  type    = string
  default = "dev"
  validation {
    condition     = contains(["dev", "prod"], var.environment)
    error_message = "environment must be dev or prod."
  }
}
variable "kubernetes_version" {
  description = "Optional region-supported AKS version. Null lets AKS select; verify with az aks get-versions before apply."
  type        = string
  default     = null
}
variable "system_vm_size" {
  type    = string
  default = "Standard_D2ds_v5"
}
variable "workload_vm_size" {
  type    = string
  default = "Standard_D2ds_v5"
}
variable "authorized_ip_ranges" {
  description = "CIDRs permitted to reach API server when private_cluster_enabled=false. Never use 0.0.0.0/0 in production."
  type        = list(string)
  default     = []
  validation {
    condition     = !contains(var.authorized_ip_ranges, "0.0.0.0/0")
    error_message = "0.0.0.0/0 is intentionally forbidden."
  }
}
variable "private_cluster_enabled" {
  type    = bool
  default = true
}
variable "enable_grafana" {
  description = "Managed Grafana incurs extra cost; explicitly opt in."
  type        = bool
  default     = false
}
variable "sre_alert_email" {
  description = "Optional Azure Monitor action-group email. Required for prod; null creates a non-notifying dev action group."
  type        = string
  default     = null
  sensitive   = true
  validation {
    condition     = var.sre_alert_email == null || can(regex("^[^@ ]+@[^@ ]+\\.[^@ ]+$", var.sre_alert_email))
    error_message = "sre_alert_email must be null or a valid email-like address."
  }
}
variable "tags" {
  type    = map(string)
  default = { owner = "portfolio", managed-by = "terraform" }
}
