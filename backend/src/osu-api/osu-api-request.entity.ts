import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';

// One request sent to the osu! API, for the admin page. Kept
// REQUEST_HISTORY_DAYS (see osu-api.service.ts).
@Entity('osu_api_request')
export class OsuApiRequest {
  @PrimaryGeneratedColumn()
  id: number;

  @Index()
  @CreateDateColumn({ type: 'timestamptz' })
  at: Date;

  @Column({ type: 'varchar' })
  priority: string;

  @Column({ type: 'varchar' })
  method: string;

  @Column({ type: 'text' })
  path: string;

  @Column()
  status: number;
}
