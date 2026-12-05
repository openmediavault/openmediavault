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
import { Component, Inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import * as _ from 'lodash';

import { DEFAULT_TEXTS } from '~/app/shared/constants/text.constants';
import { Icon } from '~/app/shared/enum/icon.enum';
import { ModalDialogConfig } from '~/app/shared/models/modal-dialog-config.type';

/**
 * A dialog with a 'Yes' and 'No' button. The accept button
 * will return the boolean value 'true', the reject button 'false'.
 */
@Component({
  selector: 'omv-confirm-dialog',
  templateUrl: './modal-dialog.component.html',
  styleUrls: ['./modal-dialog.component.scss']
})
export class ModalDialogComponent {
  // Internal
  public config: ModalDialogConfig = {} as ModalDialogConfig;
  public showConfirmCheckbox = false;

  constructor(
    matDialogRef: MatDialogRef<ModalDialogComponent>,
    @Inject(MAT_DIALOG_DATA) data: ModalDialogConfig
  ) {
    this.config = data;
    this.sanitizeConfig();
    // Close the dialog via ESC using the rejecting button, or the only
    // button if there is just one.
    matDialogRef.keydownEvents().subscribe((event: KeyboardEvent) => {
      const buttons = this.config.buttons ?? [];
      const button =
        _.find(buttons, { dialogResult: false }) ?? (buttons.length === 1 ? buttons[0] : undefined);
      if (event.key === 'Escape' && button && !button.disabled) {
        matDialogRef.close(button.dialogResult);
      }
    });
  }

  onConfirmCheckboxChange(): void {
    const button = this.config.buttons[1];
    button.disabled = !button.disabled;
  }

  protected sanitizeConfig() {
    this.config.icon = _.get(Icon, this.config.icon, this.config.icon);
    switch (this.config.template) {
      case 'confirmation':
      case 'confirmation-danger':
      case 'confirmation-critical':
        _.defaultsDeep(this.config, {
          title: DEFAULT_TEXTS.confirmation,
          icon: Icon.question,
          buttons: [
            {
              text: DEFAULT_TEXTS.no,
              dialogResult: false,
              autofocus: true
            },
            {
              text: DEFAULT_TEXTS.yes,
              dialogResult: true,
              class:
                'confirmation' === this.config.template
                  ? 'omv-background-color-pair-primary'
                  : 'omv-background-color-pair-red'
            }
          ]
        });
        if ('confirmation-critical' === this.config.template) {
          this.showConfirmCheckbox = true;
          this.config.buttons[1].disabled = true;
        }
        break;
      case 'information':
        _.defaultsDeep(this.config, {
          title: DEFAULT_TEXTS.information,
          icon: Icon.information,
          buttons: [
            {
              text: DEFAULT_TEXTS.ok,
              autofocus: true,
              dialogResult: true,
              class: 'omv-background-color-pair-primary'
            }
          ]
        });
        break;
    }
  }
}
