import { Pipe, PipeTransform } from '@angular/core';

@Pipe({
    name: 'cleanBreadcrumb'
})
export class CleanBreadcrumbPipe implements PipeTransform {
    transform(value: any): string {
        if (!value) return '';
        let str = String(value).trim();

        // 1. ABSOLUTE PURGE: Remove all slashes manually
        while (str.indexOf('/') !== -1) str = str.replace('/', '');
        while (str.indexOf('\\') !== -1) str = str.replace('\\', '');

        // 2. WHITELIST: Remove anything NOT alphanumeric or space
        str = str.replace(/[^a-zA-Z0-9\s]/g, '');

        const segments = str.split(/\s+/).filter(s => !!s);
        if (segments.length === 0) return '';

        return segments
            .map(seg => seg.charAt(0).toUpperCase() + seg.slice(1).toLowerCase())
            .join(' ');
    }
}
