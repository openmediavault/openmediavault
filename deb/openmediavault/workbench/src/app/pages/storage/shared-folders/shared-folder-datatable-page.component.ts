/**
 * This file is part of OpenMediaVault.
 *
 * @license   https://www.gnu.org/licenses/gpl.html GPL Version 3
 * @author    Volker Theile <volker.theile@openmediavault.org>
 * @copyright Copyright (c) 2009-2026 Volker Theile
 *
 * OpenMediaVault is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * any later version.
 *
 * OpenMediaVault is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU General Public License for more details.
 */
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { marker as gettext } from '@jsverse/transloco-keys-manager/marker';

import { DatatablePageConfig } from '~/app/core/components/intuition/models/datatable-page-config.type';

@Component({
  template: '<omv-intuition-datatable-page [config]="this.config"></omv-intuition-datatable-page>',
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: false
})
export class SharedFolderDatatablePageComponent {
  public config: DatatablePageConfig = {
    stateId: 'c0a05d92-2d72-11ea-9b29-33dda9c523cc',
    autoReload: false,
    hasSearchField: true,
    remoteSorting: true,
    remotePaging: true,
    remoteSearching: true,
    sorters: [
      {
        dir: 'asc',
        prop: 'name'
      }
    ],
    store: {
      proxy: {
        service: 'ShareMgmt',
        get: {
          method: 'getList'
        }
      },
      transform: {
        device: '{{ device | notavailable() }}',
        absdirpath: '{{ absdirpath | notavailable() }}'
      }
    },
    rowEnumFmt: '{{ name }}',
    columns: [
      {
        name: gettext('Name'),
        prop: 'name',
        cellTemplateName: 'text',
        cellTemplateConfig: {
          tooltip: true
        },
        flexGrow: 1,
        sortable: true
      },
      {
        name: gettext('Device'),
        prop: 'device',
        cellTemplateName: 'text',
        cellTemplateConfig: {
          tooltip: true
        },
        flexGrow: 1,
        sortable: true
      },
      {
        name: gettext('Relative Path'),
        prop: 'reldirpath',
        cellTemplateName: 'text',
        cellTemplateConfig: {
          tooltip: true
        },
        flexGrow: 1,
        sortable: true
      },
      {
        name: gettext('Absolute Path'),
        prop: 'absdirpath',
        flexGrow: 2,
        sortable: true,
        cellTemplateName: 'copyToClipboard'
      },
      {
        name: gettext('Referenced'),
        prop: '_used',
        flexGrow: 1,
        sortable: true,
        cellTemplateName: 'checkIcon'
      },
      {
        name: gettext('Tags'),
        prop: 'comment',
        cellTemplateName: 'chip',
        cellTemplateConfig: {
          separator: ','
        },
        flexGrow: 1,
        sortable: true
      },
      {
        name: gettext('Status'),
        prop: 'status',
        flexGrow: 1,
        sortable: true,
        cellTemplateName: 'chip',
        cellTemplateConfig: {
          map: {
            /* eslint-disable @typescript-eslint/naming-convention */
            OK: { value: gettext('Available'), class: 'omv-background-color-pair-success' },
            ENOTDIR: {
              value: gettext('Unavailable'),
              tooltip: gettext('Not a directory.'),
              class: 'omv-background-color-pair-error'
            },
            ENOENT: {
              value: gettext('Unavailable'),
              tooltip: gettext('Directory does not exist.'),
              class: 'omv-background-color-pair-error'
            },
            ENOENT_DB_MNTENT: {
              value: gettext('Unavailable'),
              tooltip: gettext('Database record not found.'),
              class: 'omv-background-color-pair-error'
            }
            /* eslint-enable @typescript-eslint/naming-convention */
          }
        }
      }
    ],
    actions: [
      {
        template: 'create',
        execute: {
          type: 'url',
          url: '/storage/shared-folders/create'
        }
      },
      {
        template: 'edit',
        execute: {
          type: 'url',
          url: '/storage/shared-folders/edit/{{ _selected[0].uuid }}'
        }
      },
      {
        type: 'iconButton',
        icon: 'mdi:folder-key',
        tooltip: gettext('Permissions'),
        enabledConstraints: {
          minSelected: 1,
          maxSelected: 1
        },
        execute: {
          type: 'url',
          url: '/storage/shared-folders/permissions/{{ _selected[0].uuid }}'
        }
      },
      {
        type: 'iconButton',
        icon: 'mdi:format-list-checks',
        tooltip: gettext('Access control list'),
        enabledConstraints: {
          minSelected: 1,
          maxSelected: 1,
          constraint: [
            // Enable button if the selected shared folder is located on
            // a POSIX compliant file system.
            { operator: 'truthy', arg0: { prop: 'mntent.posixacl' } }
          ]
        },
        execute: {
          type: 'url',
          url: '/storage/shared-folders/acl/{{ _selected[0].uuid }}'
        }
      },
      {
        type: 'iconButton',
        icon: 'mdi:camera',
        tooltip: gettext('Snapshots'),
        enabledConstraints: {
          minSelected: 1,
          maxSelected: 1,
          constraint: [{ operator: 'truthy', arg0: { prop: 'snapshots' } }]
        },
        execute: {
          type: 'url',
          url: '/storage/shared-folders/snapshots/{{ _selected[0].uuid }}'
        }
      },
      {
        template: 'delete',
        enabledConstraints: {
          constraint: [
            // Disable button if a selected shared folder is in use.
            { operator: 'falsy', arg0: { prop: '_used' } }
          ]
        },
        execute: {
          type: 'request',
          request: {
            service: 'ShareMgmt',
            method: 'delete',
            params: {
              uuid: '{{ uuid }}',
              recursive: false
            }
          }
        }
      },
      {
        type: 'divider'
      },
      {
        type: 'iconButton',
        icon: 'mdi:camera',
        tooltip: gettext('All Snapshots'),
        execute: {
          type: 'url',
          url: '/storage/shared-folders/snapshots'
        }
      }
    ]
  };
}
