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
import { Component, ElementRef, HostListener, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { Router } from '@angular/router';
import * as _ from 'lodash';
import { Subscription } from 'rxjs';

import {
  NavigationConfigService,
  NavigationMenuItem
} from '~/app/core/services/navigation-config.service';
import { translate } from '~/app/i18n.helper';
import { Icon } from '~/app/shared/enum/icon.enum';

@Component({
  selector: 'omv-navigation-bar',
  templateUrl: './navigation-bar.component.html',
  styleUrls: ['./navigation-bar.component.scss']
})
export class NavigationBarComponent implements OnInit, OnDestroy {
  @ViewChild('searchInput', { static: true })
  private searchInput: ElementRef<HTMLInputElement>;

  public menuItems: NavigationMenuItem[];
  public searchResults: Array<{ title: string; path: string; icon: string; url: string }> = [];
  public icon = Icon;

  private subscription: Subscription;

  constructor(
    private navigationConfig: NavigationConfigService,
    private router: Router
  ) {}

  /**
   * Focus the search field when '/' is pressed outside of an input field.
   */
  @HostListener('document:keydown', ['$event'])
  onKeydown(event: KeyboardEvent): void {
    const target = event.target as HTMLElement;
    if (
      event.key === '/' &&
      !target.isContentEditable &&
      !['INPUT', 'SELECT', 'TEXTAREA'].includes(target.tagName)
    ) {
      event.preventDefault();
      this.searchInput.nativeElement.focus();
    }
  }

  ngOnInit(): void {
    this.subscription = this.navigationConfig.configs$.subscribe((menuItems) => {
      this.menuItems = menuItems;
    });
  }

  ngOnDestroy(): void {
    this.subscription.unsubscribe();
  }

  /**
   * Find all pages whose (translated) menu path contains the given text.
   */
  onSearch(value: string): void {
    // Ignore dots, so that e.g. 'smart' finds 'S.M.A.R.T.'.
    const normalize = (text: string): string => _.toLower(text).replace(/\./g, '');
    const query = normalize(_.trim(value));
    this.searchResults = [];
    if (query.length < 2) {
      return;
    }
    const walk = (items: NavigationMenuItem[], parents: string[], icon?: string): void => {
      _.forEach(items, (item: NavigationMenuItem) => {
        const path = [...parents, translate(item.text)];
        // Use the icon of the top level menu item, e.g. 'Storage'.
        const itemIcon = icon ?? item.icon;
        if (item.children?.length > 0) {
          walk(item.children, path, itemIcon);
        } else if (item.url && _.includes(normalize(path.join(' ')), query)) {
          this.searchResults.push({
            title: _.last(path),
            path: _.initial(path).join(' › '),
            icon: itemIcon,
            url: item.url
          });
        }
      });
    };
    walk(this.menuItems, []);
  }

  onSearchSelected(url: string, input: HTMLInputElement): void {
    this.clearSearch(input);
    input.blur();
    this.router.navigateByUrl(url);
  }

  clearSearch(input: HTMLInputElement): void {
    input.value = '';
    this.searchResults = [];
  }
}
