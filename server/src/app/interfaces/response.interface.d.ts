export interface IMeta {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
}
export interface IApiResponse<T> {
    statusCode: number;
    message: string;
    data: T;
    meta?: IMeta;
}
//# sourceMappingURL=response.interface.d.ts.map