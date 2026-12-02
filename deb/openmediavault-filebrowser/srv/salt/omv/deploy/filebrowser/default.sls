# This file is part of OpenMediaVault.
#
# @license   https://www.gnu.org/licenses/gpl.html GPL Version 3
# @author    Volker Theile <volker.theile@openmediavault.org>
# @copyright Copyright (c) 2009-2026 Volker Theile
#
# OpenMediaVault is free software: you can redistribute it and/or modify
# it under the terms of the GNU General Public License as published by
# the Free Software Foundation, either version 3 of the License, or
# any later version.
#
# OpenMediaVault is distributed in the hope that it will be useful,
# but WITHOUT ANY WARRANTY; without even the implied warranty of
# MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
# GNU General Public License for more details.
#
# You should have received a copy of the GNU General Public License
# along with OpenMediaVault. If not, see <https://www.gnu.org/licenses/>.

# Documentation/Howto:
# https://github.com/filebrowser/filebrowser
# https://github.com/filebrowser/filebrowser/blob/master/Dockerfile
# https://github.com/filebrowser/filebrowser/blob/master/docker/common/defaults/settings.json
# https://caddyserver.com/docs/caddyfile

# Testing:
# podman exec -it filebrowser-app /bin/bash
# podman logs -f filebrowser-app
# podman logs -f filebrowser-proxy

{% set config = salt['omv_conf.get']('conf.service.filebrowser') %}
{% set app_image = salt['pillar.get']('default:OMV_FILEBROWSER_APP_CONTAINER_IMAGE', 'docker.io/gtstef/filebrowser:2.1.0-stable') %}
{% set proxy_image = salt['pillar.get']('default:OMV_FILEBROWSER_PROXY_CONTAINER_IMAGE', 'docker.io/library/caddy:latest') %}
{% set uname = salt['pillar.get']('default:OMV_FILEBROWSER_APP_CONTAINER_UNAME', 'filebrowser') %}
{% set gname = salt['pillar.get']('default:OMV_FILEBROWSER_APP_CONTAINER_GNAME', 'users') %}
{% set ssl_enabled = config.sslcertificateref | length > 0 %}

{% if config.enable | to_bool %}

create_filebrowser_app_container_quadlet_file:
  file.managed:
    - name: "/etc/containers/systemd/filebrowser-app.container"
    - source:
      - salt://{{ tpldir }}/files/filebrowser-app.container.j2
    - template: jinja
    - context:
        config: {{ config | json }}
    - user: root
    - group: root
    - mode: '0644'

create_filebrowser_pod_quadlet_file:
  file.managed:
    - name: "/etc/containers/systemd/filebrowser.pod"
    - source:
      - salt://{{ tpldir }}/files/filebrowser.pod.j2
    - template: jinja
    - context:
        config: {{ config | json }}
    - user: root
    - group: root
    - mode: '0644'

filebrowser_pull_app_image:
  cmd.run:
    - name: podman pull {{ app_image }}
    - unless: podman image exists {{ app_image }}
    - failhard: True

filebrowser_app_image_exists:
  cmd.run:
    - name: podman image exists {{ app_image }}
    - failhard: True

setup_filebrowser_dir:
  file.directory:
    - name: "/var/lib/filebrowser/"
    - user: {{ uname }}
    - group: {{ gname }}
    - mode: '0755'

configure_filebrowser_config:
  file.managed:
    - name: "/var/lib/filebrowser/config.yaml"
    - source:
      - salt://{{ tpldir }}/files/config.yaml.j2
    - template: jinja
    - context:
        config: {{ config | json }}
    - user: {{ uname }}
    - group: {{ gname }}
    - mode: '0644'
    - follow_symlinks: False

{% if ssl_enabled %}

create_filebrowser_proxy_container_quadlet_file:
  file.managed:
    - name: "/etc/containers/systemd/filebrowser-proxy.container"
    - source:
      - salt://{{ tpldir }}/files/filebrowser-proxy.container.j2
    - template: jinja
    - context:
        config: {{ config | json }}
    - user: root
    - group: root
    - mode: '0644'

create_filebrowser_proxy_container_caddyfile:
  file.managed:
    - name: "/var/lib/filebrowser/Caddyfile"
    - source:
      - salt://{{ tpldir }}/files/Caddyfile.j2
    - template: jinja
    - context:
        config: {{ config | json }}
    - user: root
    - group: root
    - mode: '0644'
    - follow_symlinks: False

filebrowser_pull_proxy_image:
  cmd.run:
    - name: podman pull {{ proxy_image }}
    - unless: podman image exists {{ proxy_image }}
    - failhard: True

filebrowser_proxy_image_exists:
  cmd.run:
    - name: podman image exists {{ proxy_image }}
    - failhard: True

{% else %}

remove_filebrowser_proxy_container_quadlet_file:
  file.absent:
    - name: "/etc/containers/systemd/filebrowser-proxy.container"

remove_filebrowser_proxy_container_caddyfile:
  file.absent:
    - name: "/var/lib/filebrowser/Caddyfile"

{% endif %}

filebrowser_systemctl_daemon_reload:
  module.run:
    - service.systemctl_reload:

start_filebrowser_service:
  service.running:
    - name: filebrowser-pod
    - watch:
      - file: configure_filebrowser_config
      - file: create_filebrowser_pod_quadlet_file
      - file: create_filebrowser_app_container_quadlet_file
      - file: "/etc/containers/systemd/filebrowser-proxy.container"
      - file: "/var/lib/filebrowser/Caddyfile"

{% else %}

stop_filebrowser_service:
  service.dead:
    - name: filebrowser-pod

remove_filebrowser_proxy_container_caddyfile:
  file.absent:
    - name: "/var/lib/filebrowser/Caddyfile"

remove_filebrowser_app_container_quadlet_file:
  file.absent:
    - name: "/etc/containers/systemd/filebrowser-app.container"

remove_filebrowser_proxy_container_quadlet_file:
  file.absent:
    - name: "/etc/containers/systemd/filebrowser-proxy.container"

remove_filebrowser_pod_quadlet_file:
  file.absent:
    - name: "/etc/containers/systemd/filebrowser.pod"

filebrowser_systemctl_daemon_reload:
  module.run:
    - service.systemctl_reload:

{% endif %}
