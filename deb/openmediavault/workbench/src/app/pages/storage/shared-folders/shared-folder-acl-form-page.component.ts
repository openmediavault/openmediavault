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
import { ChangeDetectionStrategy, Component, OnInit } from '@angular/core';
import { AbstractControl } from '@angular/forms';
import { marker as gettext } from '@jsverse/transloco-keys-manager/marker';
import * as _ from 'lodash';
import { Observable, Subscription } from 'rxjs';
import { distinctUntilChanged, finalize } from 'rxjs/operators';

import { FormValues } from '~/app/core/components/intuition/models/form.type';
import {
  FormPageButtonConfig,
  FormPageConfig
} from '~/app/core/components/intuition/models/form-page-config.type';
import { Unsubscribe } from '~/app/decorators';
import { translate } from '~/app/i18n.helper';
import { BaseFormPageComponent } from '~/app/pages/base-page-component';
import { ModalDialogComponent } from '~/app/shared/components/modal-dialog/modal-dialog.component';
import { NotificationType } from '~/app/shared/enum/notification-type.enum';
import { RpcObjectResponse } from '~/app/shared/models/rpc.model';
import { BlockUiService } from '~/app/shared/services/block-ui.service';
import { DialogService } from '~/app/shared/services/dialog.service';
import { NotificationService } from '~/app/shared/services/notification.service';
import { RpcService } from '~/app/shared/services/rpc.service';

@Component({
  template: '<omv-intuition-form-page [config]="this.config"></omv-intuition-form-page>',
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: false
})
export class SharedFolderAclFormPageComponent extends BaseFormPageComponent implements OnInit {
  @Unsubscribe()
  private subscriptions = new Subscription();

  public config: FormPageConfig = {
    fields: [
      {
        type: 'sharedFolderSelect',
        name: 'uuid',
        label: gettext('Name'),
        disabled: true,
        hasCreateButton: false,
        value: '{{ _routeParams.uuid }}'
      },
      {
        type: 'folderBrowser',
        name: 'file',
        label: gettext('Relative path'),
        dirType: 'sharedfolder',
        dirRefIdField: 'uuid',
        readonly: true,
        value: '/'
      },
      {
        type: 'checkbox',
        name: 'replace',
        label: gettext('Replace'),
        hint: gettext('Replace all existing permissions.'),
        value: true
      },
      {
        type: 'checkbox',
        name: 'recursive',
        label: gettext('Recursive'),
        hint: gettext('Apply permissions to files and subfolders.'),
        value: false
      },
      {
        type: 'divider',
        title: gettext('File owner and group')
      },
      {
        type: 'container',
        fields: [
          {
            type: 'select',
            name: 'owner',
            label: gettext('Owner'),
            hint: gettext('Permissions of owner.'),
            valueField: 'name',
            textField: 'description',
            filterable: true,
            store: {
              proxy: {
                service: 'UserMgmt',
                get: {
                  method: 'enumerateAllUsers',
                  params: {
                    detail: 'basic'
                  }
                }
              },
              sorters: [
                {
                  dir: 'asc',
                  prop: 'name'
                }
              ],
              transform: {
                description: '{{ name }} [{{ uid }}]'
              }
            },
            value: 'root'
          },
          {
            type: 'select',
            name: 'userperms',
            label: gettext('Permissions'),
            store: {
              data: [
                [0, gettext('None')],
                [1, gettext('Execute only')],
                [2, gettext('Write only')],
                [3, gettext('Write/Execute')],
                [4, gettext('Read only')],
                [5, gettext('Read/Execute')],
                [6, gettext('Read/Write')],
                [7, gettext('Read/Write/Execute')]
              ]
            },
            value: 7
          }
        ]
      },
      {
        type: 'container',
        fields: [
          {
            type: 'select',
            name: 'group',
            label: gettext('Group'),
            hint: gettext('Permissions of group.'),
            valueField: 'name',
            textField: 'description',
            filterable: true,
            store: {
              proxy: {
                service: 'UserMgmt',
                get: {
                  method: 'enumerateAllGroups'
                }
              },
              sorters: [
                {
                  dir: 'asc',
                  prop: 'name'
                }
              ],
              transform: {
                description: '{{ name }} [{{ gid }}]'
              }
            },
            value: 'users'
          },
          {
            type: 'select',
            name: 'groupperms',
            label: gettext('Permissions'),
            store: {
              data: [
                [0, gettext('None')],
                [1, gettext('Execute only')],
                [2, gettext('Write only')],
                [3, gettext('Write/Execute')],
                [4, gettext('Read only')],
                [5, gettext('Read/Execute')],
                [6, gettext('Read/Write')],
                [7, gettext('Read/Write/Execute')]
              ]
            },
            value: 7
          }
        ]
      },
      {
        type: 'select',
        name: 'otherperms',
        label: gettext('Others'),
        hint: gettext('Permissions of others (e.g. anonymous FTP users).'),
        store: {
          data: [
            [0, gettext('None')],
            [1, gettext('Execute only')],
            [2, gettext('Write only')],
            [3, gettext('Write/Execute')],
            [4, gettext('Read only')],
            [5, gettext('Read/Execute')],
            [6, gettext('Read/Write')],
            [7, gettext('Read/Write/Execute')]
          ]
        },
        value: 0
      },
      {
        type: 'divider',
        title: gettext('File access control lists')
      },
      {
        type: 'datatable',
        name: 'perms',
        label: gettext('User/Group permissions'),
        limit: 5,
        hasActionBar: true,
        hasSearchField: true,
        selectionType: 'none',
        stateId: 'e949380a-52b4-11f0-94b6-37aaf1d214ed',
        columns: [
          { name: gettext('Name'), prop: 'name', flexGrow: 2, sortable: true },
          {
            name: gettext('ID'),
            prop: 'id',
            flexGrow: 1,
            sortable: true
          },
          {
            name: gettext('Type'),
            prop: 'type',
            flexGrow: 1,
            sortable: true,
            cellTemplateName: 'chip',
            cellTemplateConfig: {
              map: {
                user: { value: gettext('User') },
                group: { value: gettext('Group') }
              }
            }
          },
          {
            name: gettext('System account'),
            prop: 'system',
            flexGrow: 1,
            cellTemplateName: 'checkIcon',
            sortable: true
          },
          {
            name: gettext('Permissions'),
            prop: 'perms',
            flexGrow: 3,
            sortable: true,
            cellTemplateName: 'buttonToggle',
            cellTemplateConfig: {
              buttons: [
                {
                  value: '7',
                  text: gettext('Read/Write')
                },
                {
                  value: '5',
                  text: gettext('Read-only')
                },
                {
                  value: '0',
                  text: gettext('No access')
                }
              ]
            }
          }
        ],
        actions: [
          {
            icon: 'mdi:transfer',
            tooltip: gettext('Copy permissions'),
            click: this.onCopyPermissions.bind(this)
          }
        ],
        sorters: [
          {
            dir: 'asc',
            prop: 'system'
          },
          {
            dir: 'asc',
            prop: 'name'
          }
        ],
        value: []
      }
    ],
    buttons: [
      {
        template: 'submit',
        execute: {
          type: 'click',
          click: this.onSubmit.bind(this)
        }
      },
      {
        template: 'cancel',
        execute: {
          type: 'url',
          url: '/storage/shared-folders'
        }
      }
    ]
  };

  constructor(
    private blockUiService: BlockUiService,
    private dialogService: DialogService,
    private notificationService: NotificationService,
    private rpcService: RpcService
  ) {
    super();
  }

  ngOnInit(): void {
    const self = this.page;
    // @ts-ignore
    self.doLoadData = (): Observable<RpcObjectResponse> => this.doLoadData('/');
    // @ts-ignore
    self.onLoadData = (res: RpcObjectResponse): void => this.onLoadData(res);
    this.subscriptions.add(
      self.afterViewInitEvent.subscribe(() => {
        const control: AbstractControl = self.form.formGroup.get('file');
        control?.valueChanges.pipe(distinctUntilChanged()).subscribe((value) => {
          this.doLoadData(value).subscribe((res: RpcObjectResponse) => this.onLoadData(res));
        });
      })
    );
  }

  onCopyPermissions() {
    const uuid: string = _.get(this.page.pageContext._routeParams, 'uuid');
    const values: FormValues = this.page.getFormValues();
    this.dialogService
      .open(ModalDialogComponent, {
        data: {
          template: 'confirmation',
          title: gettext('Copy permissions'),
          message: gettext('Do you really want to copy the permissions from the shared folder?')
        }
      })
      .afterClosed()
      .subscribe((choice: boolean) => {
        if (choice) {
          this.blockUiService.start(
            translate(gettext('Please wait, updating the permissions ...'))
          );
          this.rpcService
            .request('ShareMgmt', 'getPrivileges', { uuid })
            .pipe(
              finalize(() => {
                this.blockUiService.stop();
              })
            )
            .subscribe((privs: Record<string, any>) => {
              const perms = _.cloneDeep(values.perms);
              // Reset all permission by default.
              _.forEach(perms, (item) => {
                item.perms = null;
              });
              // Apply the permissions from the shared folder.
              _.forEach(privs, (priv) => {
                const a = _.find(perms, { name: priv.name, type: priv.type });
                if (!_.isUndefined(a)) {
                  a.perms = priv.perms;
                }
              });
              this.page.setFormValues({ perms }, false);
            });
        }
      });
  }

  onSubmit(buttonConfig: FormPageButtonConfig, values: Record<string, any>) {
    this.blockUiService.start(translate(gettext('Please wait, updating access control lists ...')));
    // Process RPC parameters.
    const perms = _.map(_.reject(values.perms, ['perms', null]), (obj) => {
      obj.perms = _.toInteger(obj.perms);
      return obj;
    });
    const users = _.filter(perms, ['type', 'user']);
    const groups = _.filter(perms, ['type', 'group']);
    const rpcParams = _.merge({ users, groups }, _.omit(values, 'perms'));
    this.rpcService
      .requestTask('ShareMgmt', 'setFileACL', rpcParams)
      .pipe(
        finalize(() => {
          this.blockUiService.stop();
        })
      )
      .subscribe(() => {
        this.page.markAsPristine();
        this.notificationService.show(
          NotificationType.success,
          _.get(this.page.pageContext._routeConfig, 'data.notificationTitle')
        );
      });
  }

  protected doLoadData(file: string): Observable<RpcObjectResponse> {
    const uuid: string = _.get(this.page.pageContext._routeParams, 'uuid');
    return this.rpcService.request('ShareMgmt', 'getFileACL', {
      uuid,
      file
    });
  }

  protected onLoadData(res: RpcObjectResponse): void {
    _.map(res.acl.users, (user: Record<string, any>) =>
      _.merge(user, {
        id: _.get(user, 'uid'),
        type: 'user'
      })
    );
    _.map(res.acl.groups, (group: Record<string, any>) =>
      _.merge(group, {
        id: _.get(group, 'gid'),
        type: 'group'
      })
    );
    this.page.setFormValues({
      owner: res.owner,
      group: res.group,
      userperms: res.acl.user,
      groupperms: res.acl.group,
      otherperms: res.acl.other,
      perms: _.concat(res.acl.users, res.acl.groups)
    });
  }
}
