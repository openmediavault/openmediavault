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

import { FormPageConfig } from '~/app/core/components/intuition/models/form-page-config.type';
import { BaseFormPageComponent } from '~/app/pages/base-page-component';
import { DEFAULT_TEXTS } from '~/app/shared/constants/text.constants';

@Component({
  template: '<omv-intuition-form-page [config]="this.config"></omv-intuition-form-page>',
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: false
})
export class SshCertificateCreateFormPageComponent extends BaseFormPageComponent {
  public config: FormPageConfig = {
    request: {
      service: 'CertificateMgmt',
      post: {
        method: 'createSsh'
      }
    },
    fields: [
      {
        type: 'select',
        name: 'type',
        label: gettext('Type'),
        hint: gettext('Specifies the type of key to create.'),
        value: 'ecdsa-384',
        store: {
          data: [
            ['rsa-3072', 'RSA (3072b)'],
            ['rsa-4096', 'RSA (4096b)'],
            ['ecdsa-384', 'ECDSA (P-384)'],
            ['ecdsa-521', 'ECDSA (P-521)']
          ]
        }
      },
      {
        type: 'tagInput',
        name: 'comment',
        label: gettext('Tags'),
        validators: {
          required: true
        }
      }
    ],
    buttons: [
      {
        template: 'submit',
        text: DEFAULT_TEXTS.create,
        execute: {
          type: 'url',
          url: '/system/certificate/ssh'
        }
      },
      {
        template: 'cancel',
        execute: {
          type: 'url',
          url: '/system/certificate/ssh'
        }
      }
    ]
  };
}
