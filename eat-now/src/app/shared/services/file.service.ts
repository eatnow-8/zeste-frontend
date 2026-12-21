import { Injectable } from '@angular/core';
import { ApiService } from '../../common-library/services/api.service';
import { APIPath } from '../../common-library/api-enum';
import { Observable, of } from 'rxjs';
import { map } from 'rxjs/operators';
import { HttpClient } from '@angular/common/http';

@Injectable({
    providedIn: 'root'
})
export class FileService {

    constructor(private apiService: ApiService, private http: HttpClient) { }

    /**
     * Upload multiple files
     * @param files List of files to upload
     */
    uploadFiles(files: File[]): Observable<any> {
        const formData = new FormData();
        files.forEach(file => {
            formData.append('files', file);
        });
        return this.apiService.doPostParams(APIPath.FILE_UPLOAD, formData);
    }

    /**
     * Download a file by path
     * @param filePath The server path/name of the file
     */
    downloadFile(filePath: string): Observable<any> {
        const payload = {
            requestObject: {
                filePath: filePath
            }
        };
        // Using doPost because the API returns a JSON with base64 content
        return this.apiService.doPost(APIPath.FILE_DOWNLOAD, payload);
    }

    /** An <img> src for a saved file key (a stored key is not a URL). Emits '' when the file can't be read. */
    imageSrc(key: string): Observable<string> {
        if (!key || /^(https?:|data:)/.test(key)) return of(key || '');
        const ext = (key.split('.').pop() || 'jpeg').toLowerCase().replace('jpg', 'jpeg');
        return this.downloadFile(key).pipe(map((res: any) =>
            res?.success && res.data?.content ? `data:image/${ext};base64,${res.data.content}` : ''));
    }

    /**
     * Utility to trigger a browser download from base64 string
     * @param base64Content The base64 file content
     * @param fileName The name for the saved file
     */
    triggerDownloadFromBase64(base64Content: string, fileName: string): void {
        const linkSource = `data:application/octet-stream;base64,${base64Content}`;
        const downloadLink = document.createElement("a");
        downloadLink.href = linkSource;
        downloadLink.download = fileName;
        downloadLink.click();
    }
    
    /**
     * Alternative utility using Blob for better memory handling of large files
     */
    triggerDownloadFromBase64Blob(base64Content: string, fileName: string): void {
        const byteCharacters = atob(base64Content);
        const byteNumbers = new Array(byteCharacters.length);
        for (let i = 0; i < byteCharacters.length; i++) {
            byteNumbers[i] = byteCharacters.charCodeAt(i);
        }
        const byteArray = new Uint8Array(byteNumbers);
        const blob = new Blob([byteArray], { type: 'application/octet-stream' });
        
        const url = window.URL.createObjectURL(blob);
        const downloadLink = document.createElement("a");
        downloadLink.href = url;
        downloadLink.download = fileName;
        document.body.appendChild(downloadLink);
        downloadLink.click();
        document.body.removeChild(downloadLink);
        window.URL.revokeObjectURL(url);
    }
}
