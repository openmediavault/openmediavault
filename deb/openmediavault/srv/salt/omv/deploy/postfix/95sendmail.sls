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

{% set config = salt['omv_conf.get']('conf.system.notification.email') %}

{% if config.enable | to_bool %}

remove_postfix_sendmail_wrapper:
  file.absent:
    - name: "/usr/sbin/sendmail"
    - onlyif: "dpkg-divert --list /usr/sbin/sendmail | grep -q . && test -e /usr/sbin/sendmail.real"

remove_postfix_divert_sendmail:
  cmd.run:
    - name: dpkg-divert --remove --rename /usr/sbin/sendmail

# Earlier OMV 8 releases created the diversion with `--no-rename` and
# overwrote the Postfix binary with a wrapper. In this case there is nothing
# to restore, so do not guess and let the user repair it.
verify_postfix_sendmail:
  test.fail_without_changes:
    - name: >-
        /usr/sbin/sendmail is missing or not the one shipped by the Postfix
        package. Please run 'apt-get install --reinstall postfix' and
        deploy the configuration again.
    - onlyif: "! test -x /usr/sbin/sendmail || dpkg -V postfix | grep -q ' /usr/sbin/sendmail$'"
    - require:
      - cmd: remove_postfix_divert_sendmail

{% else %}

# If email notifications are disabled, we need another sendmail wrapper,
# otherwise the Postfix sendmail wrapper (/usr/sbin/sendmail) tries to
# connect to the queue manager through a local socket. When Postfix isn't
# running, the connection attempt times out, causing the caller to hang.

postfix_divert_sendmail:
  cmd.run:
    - name: dpkg-divert --add --rename --divert /usr/sbin/sendmail.real /usr/sbin/sendmail
    - unless: "dpkg-divert --list /usr/sbin/sendmail | grep -q ."

create_postfix_sendmail_wrapper:
  file.symlink:
    - name: "/usr/sbin/sendmail"
    - target: "/usr/bin/true"
    - force: True
    - user: root
    - group: root
    - mode: '0755'
    - require:
      - cmd: postfix_divert_sendmail

{% endif %}
