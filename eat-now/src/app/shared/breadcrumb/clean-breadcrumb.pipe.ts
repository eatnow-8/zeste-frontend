import { Pipe, PipeTransform } from '@angular/core';

@Pipe({
    name: 'cleanBreadcrumb'
})
export class CleanBreadcrumbPipe implements PipeTransform {
    transform(value: any): string {
        if (!value) return '';
        let str = String(value);

        // NUCLEAR SLASH REMOVAL
        // 1. Remove all slashes completely
        str = str.replace(/[\/\\]+/g, '');

        // 2. Remove all special characters except spaces and hyphens
        str = str.replace(/[^a-zA-Z0-9\s-]/g, '');

        // 3. Split, trim, and capitalize
        const segments = str.trim().split(/\s+/).filter(s => !!s);
        if (segments.length === 0) return '';

        return segments
            .map(seg => {
                return seg.charAt(0).toUpperCase() + seg.slice(1).toLowerCase();
            })
            .filter(s => !!s)
            .join(' ');
    }
}
