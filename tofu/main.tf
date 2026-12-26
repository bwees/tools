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

import {
  to = cloudflare_dns_record.kvm
  id = "${local.zone_id}/1e998acb1ac579731cd445742339bf28"
}

resource "cloudflare_dns_record" "kvm" {
  zone_id = local.zone_id
  name    = "kvm.bwees.io"
  type    = "CNAME"
  content = local.hostname
  proxied = true
  ttl     = 1
}

import {
  to = cloudflare_ruleset.redirects
  id = "zones/${local.zone_id}/60a14e2a2d524264b4c1f3ae2d8de980"
}

resource "cloudflare_ruleset" "redirects" {
  zone_id = local.zone_id
  name    = "default"
  kind    = "zone"
  phase   = "http_request_dynamic_redirect"

  rules = [
    {
      ref         = "kvm"
      description = "Openterface KVM is a tool now"
      expression  = "http.host eq \"${cloudflare_dns_record.kvm.name}\""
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
