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
import { ChangeDetectionStrategy, Component, ElementRef, OnInit, ViewChild } from '@angular/core';
import { MatSelect, MatSelectChange } from '@angular/material/select';
import * as _ from 'lodash';
import { Subscription, throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';

import { AbstractFormFieldComponent } from '~/app/core/components/intuition/form/components/abstract-form-field-component';
import { formatFormFieldConfig } from '~/app/core/components/intuition/functions.helper';
import { Unsubscribe } from '~/app/decorators';
import { translate } from '~/app/i18n.helper';
import { DataStore } from '~/app/shared/models/data-store.type';
import { DataStoreService } from '~/app/shared/services/data-store.service';

@Component({
  selector: 'omv-form-select',
  templateUrl: './form-select.component.html',
  styleUrls: ['./form-select.component.scss'],
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: false
})
export class FormSelectComponent extends AbstractFormFieldComponent implements OnInit {
  @ViewChild(MatSelect)
  select: MatSelect;

  @ViewChild('filterInput')
  filterInput?: ElementRef<HTMLInputElement>;

  @Unsubscribe()
  private subscriptions = new Subscription();

  public loading = false;
  public filter = '';

  constructor(private dataStoreService: DataStoreService) {
    super();
  }

  get filteredOptions(): Record<string, any>[] {
    const needle = _.toLower(_.trim(this.filter));
    if (!needle) {
      return this.config.store.data;
    }
    return _.filter(this.config.store.data, (option) =>
      _.toLower(translate(option[this.config.textField])).includes(needle)
    );
  }

  override ngOnInit(): void {
    super.ngOnInit();

    const control = this.formGroup.get(this.config.name);
    _.set(control, 'reload', this.doReloadStore.bind(this));

    this.doLoadStore();

    this.subscriptions.add(
      control.valueChanges.subscribe((value) => {
        this.config.value = value;
      })
    );
  }

  onOpenedChange(opened: boolean): void {
    this.filter = '';
    if (opened) {
      // Defer, otherwise a click on the form field focuses the select again
      // (see MatSelect.onContainerClick) after the panel has been opened.
      setTimeout(() => this.filterInput?.nativeElement.focus());
    }
  }

  onFilterInput(value: string): void {
    this.filter = value;
    if (_.trim(value)) {
      // Activate the first match after the options have been rendered.
      setTimeout(() => this.select._keyManager.setFirstItemActive());
    }
  }

  onFilterKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      // Keep the focus, the search field is removed when the panel closes.
      this.select.focus();
      return;
    }
    // The panel is rendered inside the select, so the event must not bubble
    // up to it. Forward only the keys to navigate and choose an option, all
    // others are needed to edit the search text (this also replaces the
    // typeahead of the select).
    event.stopPropagation();
    if (['ArrowDown', 'ArrowUp', 'Enter', 'Tab'].includes(event.key)) {
      this.select._handleKeydown(event);
      // The sticky search field covers the first option in the viewport.
      const panel: HTMLElement = this.select.panel.nativeElement;
      const option = this.select._keyManager.activeItem?._getHostElement();
      if (option) {
        const top = option.offsetTop - this.filterInput.nativeElement.parentElement.offsetHeight;
        panel.scrollTop = Math.min(panel.scrollTop, top);
      }
    }
  }

  onSelectionChange(event: MatSelectChange): void {
    if (_.isFunction(this.config.selectionChange)) {
      const value = _.clone(event.value);
      this.config.selectionChange(value);
    }
  }

  protected override formatConfig(): void {
    super.formatConfig();
    formatFormFieldConfig([this.config], this.pageContext, ['store.proxy', 'store.filters']);
  }

  private doLoadStore(): void {
    this.loading = true;
    this.dataStoreService
      .load(this.config.store)
      .pipe(
        catchError((error) => {
          this.loading = false;
          return throwError(() => error);
        })
      )
      .subscribe(() => {
        this.loading = false;
        if (this.config.hasEmptyOption) {
          const item = {};
          _.set(item, this.config.valueField, '');
          _.set(item, this.config.textField, this.config.emptyOptionText);
          this.config.store.data.unshift(item);
        }
      });
  }

  private doReloadStore(store: DataStore): void {
    const control = this.formGroup.get(this.config.name);
    _.assign(
      this.config.store,
      // Reset several fields to make sure, the new store configuration is
      // used and not falsified by old data.
      {
        data: undefined,
        url: undefined,
        proxy: undefined
      },
      // Assign the new store config that is used to reload the data.
      store
    );
    control.setValue(null);
    this.doLoadStore();
  }
}
