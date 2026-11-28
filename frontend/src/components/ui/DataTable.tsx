import React from 'react'
import { Inbox, ArrowUpDown, ChevronLeft, ChevronRight } from 'lucide-react'
import './DataTable.css'

export interface ColumnDef<T> {
  id: string
  header: React.ReactNode
  accessor?: (row: T) => React.ReactNode
  render?: (row: T) => React.ReactNode
  width?: string | number
  align?: 'left' | 'center' | 'right'
  sortable?: boolean
}

export interface DataTableProps<T> {
  columns: ColumnDef<T>[]
  data: T[]
  keyExtractor: (row: T, index: number) => string | number
  isLoading?: boolean
  emptyMessage?: string
  emptyAction?: React.ReactNode
  // Pagination
  currentPage?: number
  pageSize?: number
  totalItems?: number
  onPageChange?: (page: number) => void
  // Sorting
  sortColumn?: string
  sortDirection?: 'asc' | 'desc'
  onSort?: (columnId: string) => void
  onRowClick?: (row: T) => void
  className?: string
}

export function DataTable<T>({
  columns,
  data,
  keyExtractor,
  isLoading = false,
  emptyMessage = 'Không có dữ liệu hiển thị',
  emptyAction,
  currentPage = 1,
  pageSize = 10,
  totalItems,
  onPageChange,
  sortColumn,
  sortDirection,
  onSort,
  onRowClick,
  className = '',
}: DataTableProps<T>) {
  const totalPages = totalItems ? Math.ceil(totalItems / pageSize) : 1
  const hasPagination = Boolean(totalItems && totalItems > pageSize && onPageChange)

  return (
    <div className={`data-table-container ${className}`.trim()}>
      <div className="data-table-scroll scrollbar-clean">
        <table className="data-table">
          <thead>
            <tr>
              {columns.map((col) => {
                const isSorted = sortColumn === col.id
                return (
                  <th
                    key={col.id}
                    style={{ width: col.width, textAlign: col.align || 'left' }}
                    className={col.sortable ? 'sortable' : ''}
                    aria-sort={isSorted ? (sortDirection === 'asc' ? 'ascending' : 'descending') : undefined}
                  >
                    {col.sortable ? (
                      <button
                        type="button"
                        className="th-sort-button"
                        onClick={() => onSort?.(col.id)}
                        style={{ justifyContent: col.align === 'right' ? 'flex-end' : col.align === 'center' ? 'center' : 'flex-start' }}
                      >
                        <span>{col.header}</span>
                        <ArrowUpDown
                          size={14}
                          className={`sort-icon ${isSorted ? `active sort-${sortDirection || 'asc'}` : ''}`}
                          aria-hidden="true"
                        />
                      </button>
                    ) : (
                      <div className="th-content" style={{ justifyContent: col.align === 'right' ? 'flex-end' : col.align === 'center' ? 'center' : 'flex-start' }}>
                        <span>{col.header}</span>
                      </div>
                    )}
                  </th>
                )
              })}
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              // Loading Skeleton Rows
              Array.from({ length: 5 }).map((_, rIdx) => (
                <tr key={`skeleton-${rIdx}`} className="skeleton-row">
                  {columns.map((col) => (
                    <td key={`skeleton-col-${col.id}`}>
                      <div className="table-skeleton-bar" />
                    </td>
                  ))}
                </tr>
              ))
            ) : data.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="empty-cell">
                  <div className="table-empty-wrap">
                    <Inbox size={36} className="empty-icon" aria-hidden="true" />
                    <p className="empty-text">{emptyMessage}</p>
                    {emptyAction && <div className="empty-action">{emptyAction}</div>}
                  </div>
                </td>
              </tr>
            ) : (
              data.map((row, idx) => (
                <tr
                  key={keyExtractor(row, idx)}
                  onClick={() => onRowClick?.(row)}
                  className={onRowClick ? 'clickable-row' : ''}
                >
                  {columns.map((col) => (
                    <td
                      key={col.id}
                      style={{ textAlign: col.align || 'left' }}
                    >
                      {col.render ? col.render(row) : col.accessor ? col.accessor(row) : null}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      {hasPagination && (
        <div className="data-table-pagination">
          <div className="pagination-info">
            Hiển thị <strong>{((currentPage - 1) * pageSize) + 1}</strong> – <strong>{Math.min(currentPage * pageSize, totalItems || 0)}</strong> trong <strong>{totalItems}</strong> bản ghi
          </div>
          <div className="pagination-controls">
            <button
              type="button"
              className="pagination-btn"
              disabled={currentPage <= 1}
              onClick={() => onPageChange?.(currentPage - 1)}
              aria-label="Trang trước"
            >
              <ChevronLeft size={16} />
            </button>
            <span className="pagination-page-indicator">
              Trang {currentPage} / {totalPages}
            </span>
            <button
              type="button"
              className="pagination-btn"
              disabled={currentPage >= totalPages}
              onClick={() => onPageChange?.(currentPage + 1)}
              aria-label="Trang tiếp"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
