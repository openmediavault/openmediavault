import { Pipe, PipeTransform } from '@angular/core';

import { LocaleService } from '~/app/shared/services/locale.service';

@Pipe({
  name: 'sort',
  standalone: false
})
export class SortPipe implements PipeTransform {
  transform(value: any[]): any[] {
    return value.sort(LocaleService.getCollator().compare);
  }
}
