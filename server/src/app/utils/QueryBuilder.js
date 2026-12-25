import AppError from "../errors/AppError.js";
class QueryBuilder {
    model;
    params;
    conditions;
    sortOptions;
    constructor(model, params, scope) {
        this.model = model;
        this.params = params;
        this.conditions = [scope];
    }
    // Search functionality
    search(fields) {
        const term = this.params.search?.trim();
        if (!term || fields.length === 0) {
            return this;
        }
        const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const pattern = new RegExp(escaped, "i");
        const alternatives = fields.map((field) => ({ [field]: pattern }));
        this.conditions.push({
            $or: alternatives,
        });
        return this;
    }
    // Exact match filtering
    filter(field, value) {
        if (value === undefined) {
            return this;
        }
        this.conditions.push({
            [field]: { $eq: value },
        });
        return this;
    }
    // Numeric and date range filtering
    range(field, bounds) {
        const { min, max } = bounds;
        if (min === undefined && max === undefined) {
            return this;
        }
        for (const bound of [min, max]) {
            if (bound !== undefined &&
                !Number.isFinite(bound.valueOf())) {
                throw new AppError(400, "Invalid range for " + field);
            }
        }
        if (min !== undefined &&
            max !== undefined &&
            min > max) {
            throw new AppError(400, "Minimum exceeds maximum for " + field);
        }
        this.conditions.push({
            [field]: {
                ...(min !== undefined && { $gte: min }),
                ...(max !== undefined && { $lte: max }),
            },
        });
        return this;
    }
    // Sorting functionality
    sort() {
        const { sortBy, sortOrder } = this.params;
        const direction = sortOrder === "asc" ? 1 : -1;
        this.sortOptions = {
            [sortBy]: direction,
            _id: direction,
        };
        return this;
    }
    // Pagination and metadata
    async paginate() {
        const { page, limit } = this.params;
        const skip = (page - 1) * limit;
        // Apply default sorting if not already applied
        if (!this.sortOptions) {
            this.sort();
        }
        // Fetch records and total count
        const [data, total] = await Promise.all([
            this.build().skip(skip).limit(limit).exec(),
            this.model
                .countDocuments()
                .and(this.conditions)
                .exec(),
        ]);
        // Generate pagination metadata
        const meta = {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit),
        };
        return {
            data,
            meta,
        };
    }
    // Build final MongoDB query
    build() {
        const query = this.model.find().and(this.conditions);
        if (this.sortOptions) {
            query.sort(this.sortOptions);
        }
        return query;
    }
}
export default QueryBuilder;
//# sourceMappingURL=QueryBuilder.js.map