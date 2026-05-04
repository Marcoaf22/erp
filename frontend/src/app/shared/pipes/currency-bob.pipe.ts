import { Pipe, PipeTransform } from '@angular/core';

@Pipe({
  name: 'currencyBob',
  standalone: true,
})
export class CurrencyBobPipe implements PipeTransform {
  transform(value: bigint | number | null | undefined, showSymbol = true): string {
    if (value === null || value === undefined) {
      return '';
    }

    const num = typeof value === 'bigint' ? Number(value) : value;
    const formatted = (num / 1_000_000).toLocaleString('es-BO', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });

    return showSymbol ? `Bs. ${formatted}` : formatted;
  }
}
