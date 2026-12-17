import type { Key, ReactNode } from "react";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export interface DataColumn<Row> {
  id: string;
  heading: string;
  cell: (row: Row) => ReactNode;
}

interface DataTableProps<Row> {
  caption: string;
  columns: readonly DataColumn<Row>[];
  rows: readonly Row[];
  rowKey: (row: Row) => Key;
  emptyMessage?: string;
}

export function DataTable<Row>({ caption, columns, rows, rowKey, emptyMessage = "No results." }: DataTableProps<Row>) {
  return (
    <Table>
      <TableCaption>{caption}</TableCaption>
      <TableHeader>
        <TableRow>{columns.map(column => <TableHead key={column.id} scope="col">{column.heading}</TableHead>)}</TableRow>
      </TableHeader>
      <TableBody>
        {rows.map(row => (
          <TableRow key={rowKey(row)}>
            {columns.map(column => <TableCell key={column.id}>{column.cell(row)}</TableCell>)}
          </TableRow>
        ))}
        {rows.length === 0 && <TableRow><TableCell colSpan={columns.length}>{emptyMessage}</TableCell></TableRow>}
      </TableBody>
    </Table>
  );
}
