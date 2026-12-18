import { Pipe, PipeTransform } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';

@Pipe({
    name: 'cleanBreadcrumb',
    pure: false
})
export class CleanBreadcrumbPipe implements PipeTransform {
    constructor(private translateService: TranslateService) {}

    transform(value: any): string {
        if (!value) return '';
        let str = String(value).trim();

        // 1. Resolve translation if it matches a key, otherwise fallback to the string itself
        if (this.translateService) {
            str = this.translateService.instant(str);
        }

        let label = String(str).trim();

        // 2. ABSOLUTE PURGE: Replace hyphens, underscores, slashes, and backslashes with spaces (prevents word-merging)
        label = label.replace(/[-_/\\]/g, ' ');

        // 3. WHITELIST: Remove anything NOT alphanumeric, space or ampersand ("License & Property")
        label = label.replace(/[^a-zA-Z0-9\s&]/g, '');

        const segments = label.split(/\s+/).filter(s => !!s);
        if (segments.length === 0) return '';

        return segments
            .map(seg => seg.charAt(0).toUpperCase() + seg.slice(1).toLowerCase())
            .join(' ');
    }
}
