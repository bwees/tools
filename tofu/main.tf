locals {
  account_id = "5e2ba2ec4aedeea294c2bf45f28c6414"
  zone_id    = "72e8e948ac04faef676a0a877bab6f9d"
  hostname   = "tools.bwees.io"

  build  = "${path.module}/../.cloudflare/output/v1/workers/default"
  config = jsondecode(file("${local.build}/worker.config.json"))
}

resource "cloudflare_worker" "tools" {
  account_id    = local.account_id
  name          = local.config.name
  observability = local.config.observability

  subdomain = {
    enabled          = local.config.workersDev
    previews_enabled = local.config.previewUrls
  }
}

resource "cloudflare_worker_version" "tools" {
  account_id         = local.account_id
  worker_id          = cloudflare_worker.tools.id
  compatibility_date = local.config.compatibilityDate
  main_module        = local.config.manifest.mainModule

  modules = concat(
    [
      for name in fileset("${local.build}/bundle", "**/*.js") : {
        name         = name
        content_type = "application/javascript+module"
        content_file = "${local.build}/bundle/${name}"
      }
    ],
    [
      {
        name         = "_headers"
        content_type = "text/plain"
        content_file = "${local.build}/assets/_headers"
      }
    ]
  )

  assets   = { directory = "${local.build}/assets" }
  bindings = [{ name = "ASSETS", type = "assets" }]
}

resource "cloudflare_workers_deployment" "tools" {
  account_id  = local.account_id
  script_name = cloudflare_worker.tools.name
  strategy    = "percentage"

  versions = [
    {
      version_id = cloudflare_worker_version.tools.id
      percentage = 100
    }
  ]
}

resource "cloudflare_workers_custom_domain" "tools" {
  account_id = local.account_id
  zone_id    = local.zone_id
  hostname   = local.hostname
  service    = cloudflare_worker.tools.name

  depends_on = [cloudflare_workers_deployment.tools]
}

resource "cloudflare_ruleset" "redirects" {
  zone_id = local.zone_id
  name    = "Redirects"
  kind    = "zone"
  phase   = "http_request_dynamic_redirect"

  rules = [
    {
      ref         = "kvm"
      description = "Openterface KVM is a tool now"
      expression  = "http.host eq \"kvm.bwees.io\""
      action      = "redirect"
      action_parameters = {
        from_value = {
          status_code = 301
          target_url  = { value = "https://${local.hostname}/kvm" }
        }
      }
    }
  ]
}
