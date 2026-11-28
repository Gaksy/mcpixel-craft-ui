import type { DefineComponent } from "vue";
import type { Variant, Size, State, Appearance } from "./CommonStyleEnum";

/** 下拉选项：对象形式或字符串形式都行 */
export interface McPixelSelectOption {
    value: any;
    label: string;
    disabled?: boolean;
    group?: string;
    groupKey?: string;
}

export interface McPixelSelectProps {
    appearance?: Appearance;
    block?: boolean;
    disabled?: boolean;
    size?: Size;
    state?: State;
    variant?: Variant;
    modelValue?: any;
    options?: McPixelSelectOption[] | string[];
    placeholder?: string;
    id?: string;
    name?: string;
    maxPanelHeight?: number;
    multiple?: boolean;
    ariaLabel?: string;
    ariaLabelledby?: string;
    ariaDescribedby?: string;
    required?: boolean;
    dataTestid?: string;
    ariaInvalid?: string | boolean;
}

declare const McPixelSelect: DefineComponent<McPixelSelectProps>;

export default McPixelSelect;