resource "cloudflare_workers_custom_domain" "tools" {
  account_id = "5e2ba2ec4aedeea294c2bf45f28c6414"
  zone_id    = "72e8e948ac04faef676a0a877bab6f9d"
  hostname   = "tools.bwees.io"
  service    = "tools"
}
