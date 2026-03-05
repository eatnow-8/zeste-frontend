import { Pipe, PipeTransform } from '@angular/core';

@Pipe({
    name: 'cleanBreadcrumb'
})
export class CleanBreadcrumbPipe implements PipeTransform {
    transform(value: any): string {
        if (!value) return '';
        let str = String(value);

        // NUCLEAR SLASH REMOVAL
        // 1. Replace all slashes (forward/back) with spaces
        str = str.replace(/[\/\\]+/g, ' ');

        // 2. Remove any remaining slashes strictly
        while (str.indexOf('/') !== -1) str = str.replace('/', ' ');
        while (str.indexOf('\\') !== -1) str = str.replace('\\', ' ');

        // 3. Split, trim, and capitalize
        const segments = str.trim().split(/\s+/).filter(s => !!s);
        if (segments.length === 0) return '';

        return segments
            .map(seg => {
                // Final guard: remove ANYTHING that isn't alphanumeric or hyphen
                const pure = seg.replace(/[^a-zA-Z0-9-]/g, '');
                if (!pure) return '';
                return pure.charAt(0).toUpperCase() + pure.slice(1).toLowerCase();
            })
            .filter(s => !!s)
            .join(' ');
    }
}
