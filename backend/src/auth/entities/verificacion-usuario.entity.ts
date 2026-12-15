import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Usuario } from './usuario.entity';

@Entity('verificacion_usuario')
export class VerificacionUsuario {
  @PrimaryGeneratedColumn('uuid')
  id_verificacion: string;

  @Column('uuid')
  id_usuario: string;

  @ManyToOne(() => Usuario, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'id_usuario' })
  usuario: Usuario;

  @Column({ length: 64 })
  codigo_hash: string;

  @Column({ type: 'timestamptz' })
  vence_en: Date;

  @Column({ default: 0 })
  intentos: number;

  @Column({ default: false })
  usado: boolean;

  @Column({ type: 'timestamptz', default: () => 'CURRENT_TIMESTAMP' })
  fecha_creacion: Date;
}
