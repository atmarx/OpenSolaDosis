# Security headers for every response.  Included from each location in
# nginx.conf because a location with its own add_header stops inheriting
# the server-level ones.
#
# script-src allows exactly https://xram.net/bar.js, the shared demo bar
# that the droplet's Caddy injects into the HTML.  The bar is fully
# trusted: shadow DOM isolates its styles, not its script, and it could
# read any field on the page.  What CSP adds is limits on where anything
# can send data (connect-src/img-src 'self'); it can't stop a top-level
# navigation, and it doesn't stop code bundled into the app ('self').
# Keeping protocol files from becoming code is the build's job
# (build/validate.ts), not this header's.
# style-src needs 'unsafe-inline' for Preact style props and the bar's
# shadow-DOM <style>.
add_header Content-Security-Policy "default-src 'self'; script-src 'self' https://xram.net/bar.js; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'" always;
add_header X-Content-Type-Options "nosniff" always;
add_header Referrer-Policy "no-referrer" always;
add_header Permissions-Policy "camera=(), microphone=(), geolocation=(), clipboard-read=()" always;
add_header Cross-Origin-Opener-Policy "same-origin" always;
