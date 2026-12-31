import {
  flattenFormFieldConfig,
  formatFormFieldConfig
} from '~/app/core/components/intuition/functions.helper';
import { FormFieldConfig } from '~/app/core/components/intuition/models/form-field-config.type';

describe('functions', () => {
  it('should flatten form field config (1)', () => {
    const fields: Array<FormFieldConfig> = [
      {
        type: 'textInput',
        name: 'a'
      },
      {
        type: 'container',
        name: 'b',
        fields: [
          {
            type: 'numberInput',
            name: 'c'
          },
          {
            type: 'passwordInput',
            name: 'd'
          }
        ]
      }
    ];
    // @ts-ignore
    expect(flattenFormFieldConfig(fields)).toEqual([
      {
        type: 'textInput',
        name: 'a'
      },
      {
        type: 'numberInput',
        name: 'c'
      },
      {
        type: 'passwordInput',
        name: 'd'
      }
    ]);
  });

  it('should not format the value of a literal form field', () => {
    const literal: FormFieldConfig = {
      type: 'textInput',
      name: 'a',
      value: '{{ 1 + 1 }}',
      disabled: '{{ 1 + 1 }}',
      literal: true
    };
    const normal: FormFieldConfig = { type: 'textInput', name: 'b', value: '{{ 1 + 1 }}' };
    // @ts-ignore
    formatFormFieldConfig([literal, normal], {}, ['value', 'disabled']);
    expect(literal.value).toBe('{{ 1 + 1 }}');
    // Only the value is skipped, other properties are still formatted.
    expect(literal.disabled).toBe('2');
    expect(normal.value).toBe('2');
  });
});
